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

describe('Shift Creation & Lifecycle (/api/v1/shifts)', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('publishes shift with 47080 paise escrow hold, edits it, and refunds on cancel', async () => {
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const walletBeforeRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/employer/wallet',
      headers: { authorization: `Bearer ${employerToken}` },
    });
    const balanceBefore = walletBeforeRes.json().data.walletBalancePaise as number;

    const start = new Date(Date.now() + 2 * 3600_000).toISOString();
    const end = new Date(Date.now() + 6 * 3600_000).toISOString();

    const createRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/shifts',
      headers: {
        authorization: `Bearer ${employerToken}`,
        'idempotency-key': randomUUID(),
      },
      payload: {
        storeId: DEV_FIXTURE_IDS.sectorVStoreId,
        title: 'Evening QSR Counter',
        roleCategory: 'PACKING',
        microSop: ['Black T-shirt', 'Service Gate B'],
        startTime: start,
        endTime: end,
        hourlyWagePaise: 10_000,
        slotsTotal: 1,
      },
    });
    expect(createRes.statusCode).toBe(201);
    const shift = createRes.json().data.shift;
    expect(shift.totalWagePaise).toBe(40_000);
    expect(shift.platformFeePaise).toBe(6_000);
    expect(shift.gstPaise).toBe(1_080);

    const walletAfterHold = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/employer/wallet',
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(walletAfterHold.json().data.walletBalancePaise).toBe(balanceBefore - 47_080);

    // Edit OPEN shift
    const editRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/v1/shifts/${shift.id}`,
      headers: { authorization: `Bearer ${employerToken}` },
      payload: { title: 'Updated QSR Counter' },
    });
    expect(editRes.statusCode).toBe(200);
    expect(editRes.json().data.shift.title).toBe('Updated QSR Counter');

    // Cancel OPEN shift -> refunds 47080
    const cancelRes = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/shifts/${shift.id}/cancel`,
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(cancelRes.statusCode).toBe(200);
    expect(cancelRes.json().data.shift.status).toBe('CANCELLED');

    const walletAfterCancel = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/employer/wallet',
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(walletAfterCancel.json().data.walletBalancePaise).toBe(balanceBefore);
  });

  it('blocks shift publish with 402 when wallet balance is insufficient', async () => {
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const start = new Date(Date.now() + 2 * 3600_000).toISOString();
    const end = new Date(Date.now() + 6 * 3600_000).toISOString();

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/shifts',
      headers: {
        authorization: `Bearer ${employerToken}`,
        'idempotency-key': randomUUID(),
      },
      payload: {
        storeId: DEV_FIXTURE_IDS.sectorVStoreId,
        title: 'Expensive Shift',
        roleCategory: 'PACKING',
        startTime: start,
        endTime: end,
        hourlyWagePaise: 50_000_000,
        slotsTotal: 1,
      },
    });
    expect(res.statusCode).toBe(402);
    expect(res.json().error.code).toBe('INSUFFICIENT_WALLET_BALANCE');
  });
});
