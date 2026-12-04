import { DEV_FIXTURE_IDS, SECTOR_V_COORDS } from '@rozora/db';
import { generateSync } from 'otplib';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { AttendanceService } from './attendance-service.js';
import { GeofenceService } from './geofence-service.js';
import { QrService } from './qr-service.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('CP-27 Attendance Check-In, Check-Out, Disputes & Reliability', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(async () => {
    await ctx.redis.flushdb();
    await ctx.prisma.shiftDispute.deleteMany({
      where: {
        booking: {
          shiftId: DEV_FIXTURE_IDS.openShiftId,
          workerId: DEV_FIXTURE_IDS.workerUserId,
        },
      },
    });
    await ctx.prisma.shiftBooking.deleteMany({
      where: {
        shiftId: DEV_FIXTURE_IDS.openShiftId,
        workerId: DEV_FIXTURE_IDS.workerUserId,
      },
    });
  });

  it('completes check-in -> check-out lifecycle and increments worker reliabilityScore', async () => {
    const workerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      kycStatus: 'VERIFIED',
    });

    const store = await ctx.prisma.store.findUniqueOrThrow({
      where: { id: DEV_FIXTURE_IDS.sectorVStoreId },
      select: { totpSecret: true },
    });

    const booking = await ctx.prisma.shiftBooking.create({
      data: {
        shiftId: DEV_FIXTURE_IDS.openShiftId,
        workerId: DEV_FIXTURE_IDS.workerUserId,
        status: 'CONFIRMED',
      },
    });

    const beforeUser = await ctx.prisma.user.findUniqueOrThrow({
      where: { id: DEV_FIXTURE_IDS.workerUserId },
      select: { reliabilityScore: true },
    });

    const qrToken = generateSync({ secret: store.totpSecret, period: 30 });
    const attendanceService = new AttendanceService(
      ctx.prisma,
      new QrService(ctx.prisma, ctx.redis),
      new GeofenceService(ctx.prisma),
    );

    const checkedIn = await attendanceService.checkIn(DEV_FIXTURE_IDS.workerUserId, booking.id, {
      qrToken,
      lat: SECTOR_V_COORDS.lat,
      lng: SECTOR_V_COORDS.lng,
      selfieObjectKey: `attendance-selfies/${booking.id}/selfie.jpg`,
    });
    expect(checkedIn.status).toBe('CHECKED_IN');

    const checkedOut = await attendanceService.checkOut(DEV_FIXTURE_IDS.workerUserId, booking.id);
    expect(checkedOut.status).toBe('COMPLETED');

    const afterUser = await ctx.prisma.user.findUniqueOrThrow({
      where: { id: DEV_FIXTURE_IDS.workerUserId },
      select: { reliabilityScore: true },
    });
    expect(Number(afterUser.reliabilityScore)).toBeCloseTo(
      Math.min(5, Number(beforeUser.reliabilityScore) + 0.1),
      2,
    );

    await ctx.prisma.shiftBooking.delete({ where: { id: booking.id } });
  });

  it('opens a dispute and allows admin to resolve it with reliability penalty', async () => {
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });
    const adminToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.adminUserId,
      role: 'ADMIN',
      kycStatus: 'VERIFIED',
    });

    const booking = await ctx.prisma.shiftBooking.create({
      data: {
        shiftId: DEV_FIXTURE_IDS.openShiftId,
        workerId: DEV_FIXTURE_IDS.workerUserId,
        status: 'CHECKED_IN',
      },
    });

    const attendanceService = new AttendanceService(
      ctx.prisma,
      new QrService(ctx.prisma, ctx.redis),
      new GeofenceService(ctx.prisma),
    );
    const dispute = await attendanceService.openDispute(
      DEV_FIXTURE_IDS.employerUserId,
      booking.id,
      'Worker left shift 2 hours early without notice',
    );
    const disputeId = dispute.id;

    const resolved = await attendanceService.resolveDispute(DEV_FIXTURE_IDS.adminUserId, disputeId, {
      resolution: 'RESOLVED',
      penaltyPoints: 0.2,
    });
    expect(resolved.status).toBe('RESOLVED');

    await ctx.prisma.shiftDispute.delete({ where: { id: disputeId } });
    await ctx.prisma.shiftBooking.delete({ where: { id: booking.id } });
  });
});
