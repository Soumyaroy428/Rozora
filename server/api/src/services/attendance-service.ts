import { type PrismaClient } from '@rozora/db';
import { AppError } from '../lib/errors.js';
import { type GeofenceService } from './geofence-service.js';
import { type QrService } from './qr-service.js';

export class AttendanceService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly qrService: QrService,
    private readonly geofenceService: GeofenceService,
  ) {}

  async checkIn(
    workerId: string,
    bookingId: string,
    input: { qrToken: string; lat: number; lng: number; selfieObjectKey: string },
  ) {
    const booking = await this.prisma.shiftBooking.findUnique({
      where: { id: bookingId },
      include: { shift: { select: { storeId: true } } },
    });

    if (!booking) {
      throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
    }
    if (booking.workerId !== workerId) {
      throw new AppError(403, 'FORBIDDEN', 'Only the assigned worker can check in');
    }
    if (booking.status !== 'CONFIRMED') {
      throw new AppError(409, 'INVALID_BOOKING_STATE', `Cannot check in from ${booking.status}`);
    }

    await this.qrService.verifyAndConsumeQrToken({
      storeId: booking.shift.storeId,
      bookingId,
      qrToken: input.qrToken,
    });

    const geofence = await this.geofenceService.verifyWithinStoreGeofence({
      storeId: booking.shift.storeId,
      lat: input.lat,
      lng: input.lng,
    });

    return this.prisma.shiftBooking.update({
      where: { id: bookingId },
      data: {
        status: 'CHECKED_IN',
        checkInAt: new Date(),
        checkInDistanceM: geofence.distanceMeters,
        checkInSelfieKey: input.selfieObjectKey,
      },
    });
  }

  async checkOut(workerId: string, bookingId: string) {
    const booking = await this.prisma.shiftBooking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
    }
    if (booking.workerId !== workerId) {
      throw new AppError(403, 'FORBIDDEN', 'Only the assigned worker can check out');
    }
    if (booking.status !== 'CHECKED_IN') {
      throw new AppError(409, 'INVALID_BOOKING_STATE', `Cannot check out from ${booking.status}`);
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.shiftBooking.update({
        where: { id: bookingId },
        data: {
          status: 'COMPLETED',
          checkOutAt: new Date(),
        },
      });

      const worker = await tx.user.findUnique({
        where: { id: workerId },
        select: { reliabilityScore: true },
      });
      if (worker) {
        const nextScore = Math.min(5, Number(worker.reliabilityScore) + 0.1);
        await tx.user.update({
          where: { id: workerId },
          data: { reliabilityScore: nextScore },
        });
      }

      await tx.adminAuditLog.create({
        data: {
          actorId: workerId,
          actorType: 'SYSTEM_CRON',
          action: 'BOOKING_COMPLETED',
          targetId: bookingId,
        },
      });

      return updated;
    });
  }

  async openDispute(userId: string, bookingId: string, reason: string) {
    const booking = await this.prisma.shiftBooking.findUnique({
      where: { id: bookingId },
      include: { shift: { select: { store: { select: { employerId: true } } } } },
    });

    if (!booking) {
      throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
    }
    if (booking.workerId !== userId && booking.shift.store.employerId !== userId) {
      throw new AppError(403, 'FORBIDDEN', 'Only booking participants can open a dispute');
    }
    if (booking.status === 'DISPUTED') {
      throw new AppError(409, 'DISPUTE_ALREADY_OPEN', 'Booking is already disputed');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.shiftBooking.update({
        where: { id: bookingId },
        data: { status: 'DISPUTED' },
      });

      const dispute = await tx.shiftDispute.create({
        data: {
          bookingId,
          raisedById: userId,
          reason,
          status: 'OPEN',
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorId: userId,
          actorType: 'SYSTEM_CRON',
          action: 'DISPUTE_OPENED',
          targetId: dispute.id,
        },
      });

      return dispute;
    });
  }

  async resolveDispute(
    adminId: string,
    disputeId: string,
    input: { resolution: 'RESOLVED' | 'REJECTED'; penaltyPoints?: number },
  ) {
    const dispute = await this.prisma.shiftDispute.findUnique({
      where: { id: disputeId },
      include: { booking: { select: { id: true, workerId: true } } },
    });

    if (!dispute) {
      throw new AppError(404, 'DISPUTE_NOT_FOUND', 'Dispute not found');
    }
    if (dispute.status !== 'OPEN') {
      throw new AppError(409, 'DISPUTE_ALREADY_RESOLVED', 'Dispute is already resolved');
    }

    return this.prisma.$transaction(async (tx) => {
      const resolved = await tx.shiftDispute.update({
        where: { id: disputeId },
        data: {
          status: input.resolution,
          resolvedById: adminId,
        },
      });

      if (input.resolution === 'RESOLVED' && input.penaltyPoints && input.penaltyPoints > 0) {
        const worker = await tx.user.findUnique({
          where: { id: dispute.booking.workerId },
          select: { reliabilityScore: true },
        });
        if (worker) {
          const nextScore = Math.max(0, Number(worker.reliabilityScore) - input.penaltyPoints);
          await tx.user.update({
            where: { id: dispute.booking.workerId },
            data: { reliabilityScore: nextScore },
          });
        }
      }

      await tx.adminAuditLog.create({
        data: {
          actorId: adminId,
          actorType: 'ADMIN_USER',
          action: 'DISPUTE_RESOLVED',
          targetId: disputeId,
        },
      });

      return resolved;
    });
  }
}
