import { DEV_FIXTURE_IDS } from '@rozora/db';
import { generateSync } from 'otplib';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { QrService } from './qr-service.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('CP-24 Dynamic QR Validation', () => {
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
  });

  it('GET /api/v1/employer/stores/:storeId/qr-seed returns 30s TOTP without leaking totpSecret', async () => {
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const res = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}/qr-seed`,
      headers: { authorization: `Bearer ${employerToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.storeId).toBe(DEV_FIXTURE_IDS.sectorVStoreId);
    expect(body.data.totpCode).toMatch(/^\d{6}$/);
    expect(body.data.stepSeconds).toBe(30);
    expect(typeof body.data.expiresAt).toBe('string');
    expect(body.data.totpSecret).toBeUndefined();
  });

  it('GET /api/v1/employer/stores/:storeId/qr-seed rejects other employers (403) and workers (403)', async () => {
    const otherEmployerToken = await ctx.sessionService.signAccessToken({
      id: '00000000-0000-4000-8000-000000000999',
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });
    const workerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      kycStatus: 'VERIFIED',
    });

    const otherRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}/qr-seed`,
      headers: { authorization: `Bearer ${otherEmployerToken}` },
    });
    expect(otherRes.statusCode).toBe(403);

    const workerRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}/qr-seed`,
      headers: { authorization: `Bearer ${workerToken}` },
    });
    expect(workerRes.statusCode).toBe(403);
  });

  it('QrService.verifyAndConsumeQrToken accepts valid 30s TOTP token and rejects replay (422 QR_TOKEN_REPLAYED)', async () => {
    const store = await ctx.prisma.store.findUniqueOrThrow({
      where: { id: DEV_FIXTURE_IDS.sectorVStoreId },
      select: { totpSecret: true },
    });
    const qrService = new QrService(ctx.prisma, ctx.redis);

    const validToken = generateSync({ secret: store.totpSecret, period: 30 });
    const bookingId = 'booking-qr-test-1';

    await expect(
      qrService.verifyAndConsumeQrToken({
        storeId: DEV_FIXTURE_IDS.sectorVStoreId,
        bookingId,
        qrToken: validToken,
      }),
    ).resolves.toBeUndefined();

    await expect(
      qrService.verifyAndConsumeQrToken({
        storeId: DEV_FIXTURE_IDS.sectorVStoreId,
        bookingId,
        qrToken: validToken,
      }),
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'QR_TOKEN_REPLAYED',
    });
  });

  it('QrService.verifyAndConsumeQrToken rejects expired or invalid token (422 EXPIRED_QR_TOKEN)', async () => {
    const store = await ctx.prisma.store.findUniqueOrThrow({
      where: { id: DEV_FIXTURE_IDS.sectorVStoreId },
      select: { totpSecret: true },
    });
    const qrService = new QrService(ctx.prisma, ctx.redis);

    const expiredEpoch = Math.floor(Date.now() / 1000) - 120;
    const expiredToken = generateSync({
      secret: store.totpSecret,
      period: 30,
      epoch: expiredEpoch,
    });

    await expect(
      qrService.verifyAndConsumeQrToken({
        storeId: DEV_FIXTURE_IDS.sectorVStoreId,
        bookingId: 'booking-qr-test-2',
        qrToken: expiredToken,
      }),
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'EXPIRED_QR_TOKEN',
    });
  });
});
