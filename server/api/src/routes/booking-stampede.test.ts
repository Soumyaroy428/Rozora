import { randomUUID } from 'node:crypto';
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

describe('Suite B: Atomic Shift Booking & 50-Worker Stampede', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('allows exactly 1 of 50 concurrent workers to claim a 1-slot shift (49 get 409)', async () => {
    const start = new Date(Date.now() + 4 * 3600_000);
    const end = new Date(Date.now() + 8 * 3600_000);

    const shift = await ctx.prisma.shift.create({
      data: {
        storeId: DEV_FIXTURE_IDS.sectorVStoreId,
        title: '50-Way Stampede Shift',
        roleCategory: 'PACKING',
        startTime: start,
        endTime: end,
        hourlyWagePaise: 10_000n,
        totalWagePaise: 40_000n,
        platformFeePaise: 6_000n,
        gstPaise: 1_080n,
        slotsTotal: 1,
      },
    });

    // Create 50 verified workers
    const workerIds: string[] = [];
    const tokens: string[] = [];
    for (let i = 0; i < 50; i += 1) {
      const phone = `+91800000${String(1000 + i)}`;
      const u = await ctx.prisma.user.upsert({
        where: { phone },
        update: { kycStatus: 'VERIFIED' },
        create: { phone, role: 'WORKER', fullName: `Stampede Worker ${i}`, kycStatus: 'VERIFIED' },
      });
      workerIds.push(u.id);
      tokens.push(
        await ctx.sessionService.signAccessToken({
          id: u.id,
          role: 'WORKER',
          kycStatus: 'VERIFIED',
        }),
      );
    }

    const results = await Promise.allSettled(
      tokens.map((token) =>
        ctx.app.inject({
          method: 'POST',
          url: `/api/v1/shifts/${shift.id}/claim`,
          headers: {
            authorization: `Bearer ${token}`,
            'idempotency-key': randomUUID(),
          },
        }),
      ),
    );

    const statusCodes = results.flatMap((r) =>
      r.status === 'fulfilled' ? [r.value.statusCode] : [],
    );

    const createdCount = statusCodes.filter((code) => code === 201).length;
    const conflictCount = statusCodes.filter((code) => code === 409).length;

    expect(createdCount).toBe(1);
    expect(conflictCount).toBe(49);

    const updatedShift = await ctx.prisma.shift.findUniqueOrThrow({ where: { id: shift.id } });
    expect(updatedShift.slotsFilled).toBe(1);
    expect(updatedShift.status).toBe('FILLED');

    const bookingCount = await ctx.prisma.shiftBooking.count({ where: { shiftId: shift.id } });
    expect(bookingCount).toBe(1);
  }, 20_000);

  it('rejects unverified KYC worker with 403 KYC_INCOMPLETE', async () => {
    const phone = '+918000009999';
    const unverified = await ctx.prisma.user.upsert({
      where: { phone },
      update: { kycStatus: 'PENDING' },
      create: { phone, role: 'WORKER', fullName: 'Unverified Worker', kycStatus: 'PENDING' },
    });
    const token = await ctx.sessionService.signAccessToken({
      id: unverified.id,
      role: 'WORKER',
      kycStatus: 'PENDING',
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/shifts/${DEV_FIXTURE_IDS.openShiftId}/claim`,
      headers: {
        authorization: `Bearer ${token}`,
        'idempotency-key': randomUUID(),
      },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('KYC_INCOMPLETE');
  });
});
