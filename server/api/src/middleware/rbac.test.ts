import { DEV_FIXTURE_IDS } from '@rozora/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('RBAC & Tenant Isolation', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('rejects unauthenticated requests with 401 UNAUTHORIZED', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/v1/me' });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('UNAUTHORIZED');
  });

  it('blocks WORKER from ADMIN and EMPLOYER routes with 403 FORBIDDEN', async () => {
    const workerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      kycStatus: 'VERIFIED',
    });

    const adminRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/admin/ping',
      headers: { authorization: `Bearer ${workerToken}` },
    });
    expect(adminRes.statusCode).toBe(403);
    expect(adminRes.json().error.code).toBe('FORBIDDEN');

    const storeRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}`,
      headers: { authorization: `Bearer ${workerToken}` },
    });
    expect(storeRes.statusCode).toBe(403);
  });

  it('blocks cross-employer IDOR access to another employer store with 403 FORBIDDEN', async () => {
    const otherEmployerToken = await ctx.sessionService.signAccessToken({
      id: '00000000-0000-4000-8000-999999999999',
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const res = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}`,
      headers: { authorization: `Bearer ${otherEmployerToken}` },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('FORBIDDEN');
  });

  it('allows owning EMPLOYER to access their own store and ADMIN to access admin routes', async () => {
    const ownerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const storeRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
    });
    expect(storeRes.statusCode).toBe(200);
    expect(storeRes.json().data.store.id).toBe(DEV_FIXTURE_IDS.sectorVStoreId);

    const adminToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.adminUserId,
      role: 'ADMIN',
      kycStatus: 'VERIFIED',
    });

    const adminRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/admin/ping',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminRes.statusCode).toBe(200);
    expect(adminRes.json().data.pong).toBe(true);
  });
});
