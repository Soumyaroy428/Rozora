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

describe('Geospatial Shift Discovery (GET /api/v1/shifts/nearby)', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('finds Sector V shifts within 5 km and excludes when 15 km away', async () => {
    const workerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      kycStatus: 'VERIFIED',
    });

    // Near Salt Lake Sector V (22.5726, 88.4339)
    const nearRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/shifts/nearby?lat=22.5726&lng=88.4339&radiusKm=5&excludeClassConflicts=false',
      headers: { authorization: `Bearer ${workerToken}` },
    });
    expect(nearRes.statusCode).toBe(200);
    const shifts = nearRes.json().data.shifts as Array<{ distanceMeters: number }>;
    expect(shifts.length).toBeGreaterThanOrEqual(1);
    expect(shifts[0]!.distanceMeters).toBeLessThan(5000);

    // ~15 km away (22.44, 88.35)
    const farRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/shifts/nearby?lat=22.44&lng=88.35&radiusKm=2&excludeClassConflicts=false',
      headers: { authorization: `Bearer ${workerToken}` },
    });
    expect(farRes.statusCode).toBe(200);
    expect(farRes.json().data.shifts.length).toBe(0);
  });

  it('filters out shifts overlapping worker_timetable_blocks when excludeClassConflicts=true', async () => {
    const workerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      kycStatus: 'VERIFIED',
    });

    // Create a full-day timetable block for all 7 days for this test, then clean up
    const blocks = await Promise.all(
      [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) =>
        ctx.prisma.workerTimetableBlock.create({
          data: {
            workerId: DEV_FIXTURE_IDS.workerUserId,
            dayOfWeek,
            startMinute: 0,
            endMinute: 1440,
          },
        }),
      ),
    );

    try {
      const filteredRes = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/shifts/nearby?lat=22.5726&lng=88.4339&radiusKm=5&excludeClassConflicts=true',
        headers: { authorization: `Bearer ${workerToken}` },
      });
      expect(filteredRes.statusCode).toBe(200);
      expect(filteredRes.json().data.shifts.length).toBe(0);

      const unfilteredRes = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/shifts/nearby?lat=22.5726&lng=88.4339&radiusKm=5&excludeClassConflicts=false',
        headers: { authorization: `Bearer ${workerToken}` },
      });
      expect(unfilteredRes.statusCode).toBe(200);
      expect(unfilteredRes.json().data.shifts.length).toBeGreaterThanOrEqual(1);
    } finally {
      await ctx.prisma.workerTimetableBlock.deleteMany({
        where: { id: { in: blocks.map((b) => b.id) } },
      });
    }
  });
});
