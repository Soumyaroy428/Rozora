import { DEV_FIXTURE_IDS } from '@rozora/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';
import { type ApiEnv } from './config/env.js';
import { StorageService } from './services/storage-service.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('CP-37 Security & Privacy Audit', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('rejects unauthenticated requests to protected endpoints with 401', async () => {
    const routes = [
      { method: 'GET' as const, url: '/api/v1/me' },
      { method: 'GET' as const, url: '/api/v1/employer/stores' },
      {
        method: 'GET' as const,
        url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}/qr-seed`,
      },
      { method: 'POST' as const, url: '/api/v1/attendance/selfie-upload-url' },
    ];

    for (const r of routes) {
      const res = await ctx.app.inject({ method: r.method, url: r.url });
      expect(res.statusCode).toBe(401);
    }
  });

  it('never leaks totpSecret or otpHash in store/qr-seed/me responses', async () => {
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const storesRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/employer/stores',
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(storesRes.statusCode).toBe(200);
    expect(storesRes.body).not.toContain('totpSecret');

    const qrRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}/qr-seed`,
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(qrRes.statusCode).toBe(200);
    expect(qrRes.body).not.toContain('totpSecret');

    const meRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/me',
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.body).not.toContain('otpHash');
  });

  it('enforces cross-role RBAC (403) and signed storage URL integrity (403)', async () => {
    const workerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      kycStatus: 'VERIFIED',
    });

    const res = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}/qr-seed`,
      headers: { authorization: `Bearer ${workerToken}` },
    });
    expect(res.statusCode).toBe(403);

    const storage = new StorageService({ signingSecret: 'audit-secret' });
    expect(() =>
      storage.verifySignedToken({
        method: 'GET',
        objectKey: 'attendance-selfies/b1/s.jpg',
        exp: Math.floor(Date.now() / 1000) + 60,
        sig: 'deadbeef'.repeat(8),
      }),
    ).toThrow(/signature/i);
  });
});
