import { DEV_FIXTURE_IDS, SECTOR_V_COORDS } from '@rozora/db';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { type ApiEnv } from './config/env.js';
import { AttendanceService } from './services/attendance-service.js';
import { GeofenceService } from './services/geofence-service.js';
import { QrService } from './services/qr-service.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('CP-36 E2E Critical Journey', () => {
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
    await ctx.prisma.shiftBooking.deleteMany({
      where: {
        shiftId: DEV_FIXTURE_IDS.openShiftId,
        workerId: DEV_FIXTURE_IDS.workerUserId,
      },
    });
  });

  it('runs Employer QR seed -> Worker selfie URL -> Check-in -> Check-out end-to-end', async () => {
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });
    const workerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      kycStatus: 'VERIFIED',
    });

    const qrRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}/qr-seed`,
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(qrRes.statusCode).toBe(200);
    const { totpCode } = qrRes.json().data as { totpCode: string };

    const booking = await ctx.prisma.shiftBooking.create({
      data: {
        shiftId: DEV_FIXTURE_IDS.openShiftId,
        workerId: DEV_FIXTURE_IDS.workerUserId,
        status: 'CONFIRMED',
      },
    });

    const selfieRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/attendance/selfie-upload-url',
      headers: { authorization: `Bearer ${workerToken}` },
      payload: { bookingId: booking.id, contentType: 'image/jpeg' },
    });
    expect(selfieRes.statusCode).toBe(200);
    const { objectKey } = selfieRes.json().data as { objectKey: string };

    const attendanceService = new AttendanceService(
      ctx.prisma,
      new QrService(ctx.prisma, ctx.redis),
      new GeofenceService(ctx.prisma),
    );

    const checkedIn = await attendanceService.checkIn(DEV_FIXTURE_IDS.workerUserId, booking.id, {
      qrToken: totpCode,
      lat: SECTOR_V_COORDS.lat,
      lng: SECTOR_V_COORDS.lng,
      selfieObjectKey: objectKey,
    });
    expect(checkedIn.status).toBe('CHECKED_IN');

    const completed = await attendanceService.checkOut(DEV_FIXTURE_IDS.workerUserId, booking.id);
    expect(completed.status).toBe('COMPLETED');

    await ctx.prisma.shiftBooking.delete({ where: { id: booking.id } });
  });
});
