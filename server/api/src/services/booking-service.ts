import { randomUUID } from 'node:crypto';
import { type BookingStatus, type PrismaClient, type ShiftStatus } from '@rozora/db';
import { type Redis } from 'ioredis';
import { AppError } from '../lib/errors.js';

const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

interface LockedShiftRow {
  id: string;
  status: ShiftStatus;
  slots_total: number;
  slots_filled: number;
  min_trust_tier: number;
  start_time: Date;
  end_time: Date;
}

export class BookingService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis,
  ) {}

  private async acquireLock(shiftId: string): Promise<string> {
    const key = `lock:shift:claim:${shiftId}`;
    const token = randomUUID();
    // Bounded spin-wait up to ~300ms so concurrent bursts serialize cleanly
    for (let attempt = 0; attempt < 15; attempt += 1) {
      const ok = await this.redis.set(key, token, 'PX', 5000, 'NX');
      if (ok === 'OK') {
        return token;
      }
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new AppError(409, 'SHIFT_BUSY', 'Shift is currently being claimed; please retry');
  }

  private async releaseLock(shiftId: string, token: string): Promise<void> {
    await this.redis.eval(RELEASE_LOCK_LUA, 1, `lock:shift:claim:${shiftId}`, token);
  }

  async claimShift(
    workerId: string,
    shiftId: string,
  ): Promise<{ bookingId: string; status: BookingStatus }> {
    const worker = await this.prisma.user.findUnique({
      where: { id: workerId },
      select: {
        kycStatus: true,
        suspendedUntil: true,
        completedShiftsCount: true,
        reliabilityScore: true,
      },
    });

    if (!worker || worker.kycStatus !== 'VERIFIED') {
      throw new AppError(403, 'KYC_INCOMPLETE', 'Complete KYC verification before claiming shifts');
    }
    if (worker.suspendedUntil && worker.suspendedUntil > new Date()) {
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'Account is temporarily suspended');
    }

    const lockToken = await this.acquireLock(shiftId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<LockedShiftRow[]>`
          SELECT id, status, slots_total, slots_filled, min_trust_tier, start_time, end_time
          FROM shifts
          WHERE id = ${shiftId}::uuid
          FOR UPDATE
        `;

        const shift = rows[0];
        if (!shift) {
          throw new AppError(404, 'SHIFT_NOT_FOUND', 'Shift not found');
        }

        if (
          shift.min_trust_tier > 1 &&
          (worker.completedShiftsCount < 10 || Number(worker.reliabilityScore) < 4.8)
        ) {
          throw new AppError(
            403,
            'TRUST_TIER_LOCKED',
            'Requires 10+ completed shifts and 4.8+ rating',
          );
        }

        if (shift.status !== 'OPEN' || shift.slots_filled >= shift.slots_total) {
          throw new AppError(409, 'SHIFT_FULL', 'No slots remaining on this shift');
        }

        const overlapping = await tx.shiftBooking.findFirst({
          where: {
            workerId,
            status: { in: ['CONFIRMED', 'CHECKED_IN'] },
            shift: {
              startTime: { lt: shift.end_time },
              endTime: { gt: shift.start_time },
            },
          },
          select: { id: true },
        });

        if (overlapping) {
          throw new AppError(
            409,
            'OVERLAPPING_BOOKING',
            'You already have an overlapping shift booking',
          );
        }

        const booking = await tx.shiftBooking.create({
          data: {
            shiftId,
            workerId,
            status: 'CONFIRMED',
          },
          select: { id: true, status: true },
        });

        const nextFilled = shift.slots_filled + 1;
        await tx.shift.update({
          where: { id: shiftId },
          data: {
            slotsFilled: nextFilled,
            status: nextFilled >= shift.slots_total ? 'FILLED' : 'OPEN',
          },
        });

        return { bookingId: booking.id, status: booking.status };
      });
    } finally {
      await this.releaseLock(shiftId, lockToken);
    }
  }

  async listWorkerBookings(workerId: string) {
    return this.prisma.shiftBooking.findMany({
      where: { workerId },
      include: {
        shift: {
          select: {
            id: true,
            title: true,
            startTime: true,
            endTime: true,
            totalWagePaise: true,
            store: { select: { id: true, name: true, hubSlug: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async cancelBooking(
    workerId: string,
    bookingId: string,
  ): Promise<{ bookingId: string; status: BookingStatus }> {
    return this.prisma.$transaction(async (tx) => {
      const booking = await tx.shiftBooking.findUnique({
        where: { id: bookingId },
        select: { id: true, shiftId: true, workerId: true, status: true },
      });

      if (!booking) {
        throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
      }
      if (booking.workerId !== workerId) {
        throw new AppError(403, 'FORBIDDEN', 'You do not own this booking');
      }
      if (booking.status !== 'CONFIRMED') {
        throw new AppError(409, 'BOOKING_NOT_CANCELLABLE', 'Only CONFIRMED bookings can cancel');
      }

      await tx.shiftBooking.update({
        where: { id: bookingId },
        data: { status: 'CANCELLED' },
      });

      await tx.$executeRaw`
        UPDATE shifts
        SET slots_filled = GREATEST(slots_filled - 1, 0),
            status = CASE WHEN status = 'FILLED' THEN 'OPEN'::"ShiftStatus" ELSE status END
        WHERE id = ${booking.shiftId}::uuid
      `;

      return { bookingId, status: 'CANCELLED' };
    });
  }
}
