import { DEV_FIXTURE_IDS } from '@rozora/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { StorageService } from './storage-service.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('CP-26 Selfie Evidence Signed Storage', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('POST /api/v1/attendance/selfie-upload-url issues signed PUT URL for worker and rejects employer (403)', async () => {
    const workerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      kycStatus: 'VERIFIED',
    });
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const okRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/attendance/selfie-upload-url',
      headers: { authorization: `Bearer ${workerToken}` },
      payload: {
        bookingId: '00000000-0000-4000-8000-000000000501',
        contentType: 'image/jpeg',
      },
    });
    expect(okRes.statusCode).toBe(200);
    const data = okRes.json().data;
    expect(data.objectKey).toMatch(
      /^attendance-selfies\/00000000-0000-4000-8000-000000000501\/.*\.jpg$/,
    );
    expect(data.url).toContain('op=put');
    expect(data.url).toContain('sig=');

    const forbiddenRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/attendance/selfie-upload-url',
      headers: { authorization: `Bearer ${employerToken}` },
      payload: {
        bookingId: '00000000-0000-4000-8000-000000000501',
      },
    });
    expect(forbiddenRes.statusCode).toBe(403);
  });

  it('GET /api/v1/attendance/selfie-read-url issues signed GET URL for employer and rejects worker (403)', async () => {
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

    const objectKey = 'attendance-selfies/00000000-0000-4000-8000-000000000501/sample.jpg';

    const okRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/attendance/selfie-read-url?objectKey=${encodeURIComponent(objectKey)}`,
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(okRes.statusCode).toBe(200);
    expect(okRes.json().data.url).toContain('op=get');

    const forbiddenRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/attendance/selfie-read-url?objectKey=${encodeURIComponent(objectKey)}`,
      headers: { authorization: `Bearer ${workerToken}` },
    });
    expect(forbiddenRes.statusCode).toBe(403);
  });

  it('StorageService.verifySignedToken validates signature and rejects expired or tampered tokens', () => {
    const storage = new StorageService({ signingSecret: 'test-secret' });
    const signed = storage.createSignedReadUrl({
      objectKey: 'attendance-selfies/booking-1/selfie.jpg',
      ttlSeconds: 60,
    });
    const parsed = new URL(signed.url);
    const exp = Number(parsed.searchParams.get('exp'));
    const sig = parsed.searchParams.get('sig') ?? '';

    expect(() =>
      storage.verifySignedToken({
        method: 'GET',
        objectKey: signed.objectKey,
        exp,
        sig,
      }),
    ).not.toThrow();

    expect(() =>
      storage.verifySignedToken({
        method: 'GET',
        objectKey: signed.objectKey,
        exp: exp - 1000,
        sig,
      }),
    ).toThrow(/expired/i);

    expect(() =>
      storage.verifySignedToken({
        method: 'GET',
        objectKey: signed.objectKey,
        exp,
        sig: '0'.repeat(64),
      }),
    ).toThrow(/signature/i);
  });
});
