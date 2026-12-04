import { DEV_FIXTURE_IDS, SECTOR_V_COORDS } from '@rozora/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { GeofenceService } from './geofence-service.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('CP-25 PostGIS Geofence Validation', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('accepts coordinates within store geofence radius', async () => {
    const geofenceService = new GeofenceService(ctx.prisma);

    const result = await geofenceService.verifyWithinStoreGeofence({
      storeId: DEV_FIXTURE_IDS.sectorVStoreId,
      lat: SECTOR_V_COORDS.lat,
      lng: SECTOR_V_COORDS.lng,
    });

    expect(result.distanceMeters).toBe(0);
    expect(result.allowedRadiusMeters).toBeGreaterThan(0);
  });

  it('rejects coordinates outside store geofence with 422 GEOFENCE_VIOLATION', async () => {
    const geofenceService = new GeofenceService(ctx.prisma);

    // ~500m north of Sector V store
    await expect(
      geofenceService.verifyWithinStoreGeofence({
        storeId: DEV_FIXTURE_IDS.sectorVStoreId,
        lat: SECTOR_V_COORDS.lat + 0.005,
        lng: SECTOR_V_COORDS.lng,
      }),
    ).rejects.toMatchObject({
      statusCode: 422,
      code: 'GEOFENCE_VIOLATION',
    });
  });

  it('throws 404 STORE_NOT_FOUND for unknown storeId', async () => {
    const geofenceService = new GeofenceService(ctx.prisma);

    await expect(
      geofenceService.verifyWithinStoreGeofence({
        storeId: '00000000-0000-4000-8000-000000000999',
        lat: SECTOR_V_COORDS.lat,
        lng: SECTOR_V_COORDS.lng,
      }),
    ).rejects.toMatchObject({
      statusCode: 404,
      code: 'STORE_NOT_FOUND',
    });
  });
});
