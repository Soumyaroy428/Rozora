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

describe('Employer Store Management (/api/v1/employer/stores)', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('creates store with PostGIS coordinates, lists own stores, and updates geofence', async () => {
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const createRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/employer/stores',
      headers: { authorization: `Bearer ${employerToken}` },
      payload: {
        name: 'New Town Dark Store #1',
        hubSlug: 'kolkata-new-town',
        addressLine: 'Action Area I, New Town, Kolkata 700156',
        lat: 22.5867,
        lng: 88.4583,
        geofenceRadiusM: 120,
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json().data.store;
    expect(created.lat).toBeCloseTo(22.5867, 4);
    expect(created.lng).toBeCloseTo(88.4583, 4);
    expect(created.totpSecret).toBeUndefined();

    const listRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/employer/stores',
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data.stores.length).toBeGreaterThanOrEqual(2);

    const patchRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/employer/stores/${created.id}`,
      headers: { authorization: `Bearer ${employerToken}` },
      payload: { geofenceRadiusM: 160 },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().data.store.geofenceRadiusM).toBe(160);
  });

  it('blocks cross-employer PATCH with 403 and invalid geofenceRadiusM with 400', async () => {
    const otherEmployerToken = await ctx.sessionService.signAccessToken({
      id: '00000000-0000-4000-8000-999999999999',
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const forbiddenRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/employer/stores/${DEV_FIXTURE_IDS.sectorVStoreId}`,
      headers: { authorization: `Bearer ${otherEmployerToken}` },
      payload: { geofenceRadiusM: 150 },
    });
    expect(forbiddenRes.statusCode).toBe(403);

    const ownerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const badRadiusRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/employer/stores',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        name: 'Invalid Store',
        hubSlug: 'kolkata-sector-v',
        addressLine: 'Sector V, Kolkata',
        lat: 22.57,
        lng: 88.43,
        geofenceRadiusM: 10,
      },
    });
    expect(badRadiusRes.statusCode).toBe(400);
  });
});
