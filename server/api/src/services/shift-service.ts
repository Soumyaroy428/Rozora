import { randomUUID } from 'node:crypto';
import { type PrismaClient, type ShiftStatus } from '@rozora/db';
import { type Redis } from 'ioredis';
import { AppError } from '../lib/errors.js';
import { assertStoreOwnership } from '../middleware/auth.js';
import { OPEN_SHIFTS_CACHE_KEY } from './discovery-service.js';
import { EscrowService } from './escrow-service.js';

export interface ShiftDto {
  id: string;
  storeId: string;
  title: string;
  roleCategory: string;
  minTrustTier: number;
  microSop: unknown;
  startTime: string;
  endTime: string;
  hourlyWagePaise: number;
  totalWagePaise: number;
  platformFeePaise: number;
  gstPaise: number;
  slotsTotal: number;
  slotsFilled: number;
  status: ShiftStatus;
}

function mapShift(s: {
  id: string;
  storeId: string;
  title: string;
  roleCategory: string;
  minTrustTier: number;
  microSop: unknown;
  startTime: Date;
  endTime: Date;
  hourlyWagePaise: bigint;
  totalWagePaise: bigint;
  platformFeePaise: bigint;
  gstPaise: bigint;
  slotsTotal: number;
  slotsFilled: number;
  status: ShiftStatus;
}): ShiftDto {
  return {
    id: s.id,
    storeId: s.storeId,
    title: s.title,
    roleCategory: s.roleCategory,
    minTrustTier: s.minTrustTier,
    microSop: s.microSop,
    startTime: s.startTime.toISOString(),
    endTime: s.endTime.toISOString(),
    hourlyWagePaise: Number(s.hourlyWagePaise),
    totalWagePaise: Number(s.totalWagePaise),
    platformFeePaise: Number(s.platformFeePaise),
    gstPaise: Number(s.gstPaise),
    slotsTotal: s.slotsTotal,
    slotsFilled: s.slotsFilled,
    status: s.status,
  };
}

export class ShiftService {
  private readonly escrow: EscrowService;

  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis?: Redis,
  ) {
    this.escrow = new EscrowService(prisma);
  }

  private async invalidateOpenShiftsCache(): Promise<void> {
    if (!this.redis) return;
    try {
      await this.redis.del(OPEN_SHIFTS_CACHE_KEY);
    } catch {
      // Cache invalidation is best-effort; TTL bounds staleness
    }
  }

  async publishShift(
    employerId: string,
    input: {
      storeId: string;
      title: string;
      roleCategory: string;
      minTrustTier: number;
      microSop: string[];
      startTime: string;
      endTime: string;
      hourlyWagePaise: number;
      slotsTotal: number;
    },
  ): Promise<ShiftDto> {
    await assertStoreOwnership(this.prisma, input.storeId, employerId);

    const start = new Date(input.startTime);
    const end = new Date(input.endTime);
    if (end <= start) {
      throw new AppError(400, 'INVALID_TIME_WINDOW', 'endTime must be after startTime');
    }

    const durationHours = (end.getTime() - start.getTime()) / 3_600_000;
    const totalWagePaise = BigInt(Math.round(input.hourlyWagePaise * durationHours));
    const platformFeePaise = BigInt(Math.round(Number(totalWagePaise) * 0.15));
    const gstPaise = BigInt(Math.round(Number(platformFeePaise) * 0.18));
    const totalCostPaise =
      (totalWagePaise + platformFeePaise + gstPaise) * BigInt(input.slotsTotal);

    const shiftId = randomUUID();
    await this.escrow.holdShiftEscrow({
      employerId,
      shiftId,
      totalCostPaise,
    });

    const created = await this.prisma.shift.create({
      data: {
        id: shiftId,
        storeId: input.storeId,
        title: input.title,
        roleCategory: input.roleCategory,
        minTrustTier: input.minTrustTier,
        microSop: input.microSop,
        startTime: start,
        endTime: end,
        hourlyWagePaise: BigInt(input.hourlyWagePaise),
        totalWagePaise,
        platformFeePaise,
        gstPaise,
        slotsTotal: input.slotsTotal,
        slotsFilled: 0,
        status: 'OPEN',
      },
    });

    await this.invalidateOpenShiftsCache();
    return mapShift(created);
  }

  async listEmployerShifts(employerId: string): Promise<ShiftDto[]> {
    const shifts = await this.prisma.shift.findMany({
      where: { store: { employerId } },
      orderBy: { startTime: 'desc' },
      take: 100,
    });
    return shifts.map(mapShift);
  }

  async editShift(
    employerId: string,
    shiftId: string,
    input: { title?: string; microSop?: string[] },
  ): Promise<ShiftDto> {
    const existing = await this.prisma.shift.findUnique({
      where: { id: shiftId },
      include: { store: { select: { employerId: true } } },
    });

    if (!existing) {
      throw new AppError(404, 'SHIFT_NOT_FOUND', 'Shift not found');
    }
    if (existing.store.employerId !== employerId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this shift');
    }
    if (existing.status !== 'OPEN') {
      throw new AppError(409, 'SHIFT_NOT_EDITABLE', 'Only OPEN shifts can be edited');
    }

    const updated = await this.prisma.shift.update({
      where: { id: shiftId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.microSop !== undefined ? { microSop: input.microSop } : {}),
      },
    });

    await this.invalidateOpenShiftsCache();
    return mapShift(updated);
  }

  async cancelShift(employerId: string, shiftId: string): Promise<ShiftDto> {
    const existing = await this.prisma.shift.findUnique({
      where: { id: shiftId },
      include: { store: { select: { employerId: true } } },
    });

    if (!existing) {
      throw new AppError(404, 'SHIFT_NOT_FOUND', 'Shift not found');
    }
    if (existing.store.employerId !== employerId) {
      throw new AppError(403, 'FORBIDDEN', 'You do not own this shift');
    }
    if (existing.status !== 'OPEN' && existing.status !== 'FILLED') {
      throw new AppError(
        409,
        'SHIFT_NOT_CANCELLABLE',
        'Shift cannot be cancelled in current state',
      );
    }

    const refundPaise =
      (existing.totalWagePaise + existing.platformFeePaise + existing.gstPaise) *
      BigInt(existing.slotsTotal);

    await this.escrow.releaseShiftRefund({
      employerId,
      shiftId,
      refundPaise,
    });

    const updated = await this.prisma.shift.update({
      where: { id: shiftId },
      data: { status: 'CANCELLED' },
    });

    await this.invalidateOpenShiftsCache();
    return mapShift(updated);
  }
}
