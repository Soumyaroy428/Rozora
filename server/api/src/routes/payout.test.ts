import { createHmac, randomUUID } from 'node:crypto';
import { DEV_FIXTURE_IDS } from '@rozora/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { PayoutService } from '../services/payout-service.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
  CASHFREE_WEBHOOK_SECRET: 'whsec_test_cashfree_secret',
  RAZORPAY_WEBHOOK_SECRET: 'whsec_test_razorpay_secret',
};

describe('Suite D: Payout Queuing & Webhook Chaos Idempotency', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;
  let payoutService: PayoutService;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
    payoutService = new PayoutService(ctx.prisma, ctx.redis);
  });

  afterAll(async () => {
    await payoutService.close();
    await ctx.app.close();
  });

  it('rejects forged payout webhook signature with 401', async () => {
    const raw = JSON.stringify({
      event: 'TRANSFER_SUCCESS',
      idempotencyKey: 'payout_booking_fake',
      utrNumber: 'UTR123456',
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/webhooks/cashfree/payout',
      headers: {
        'content-type': 'application/json',
        'x-webhook-signature': 'bad_sig',
      },
      payload: raw,
    });
    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('WEBHOOK_SIGNATURE_INVALID');
  });

  it('handles 3 concurrent TRANSFER_SUCCESS webhooks + stale PROCESSING with single ledger debit', async () => {
    // Create a shift + booking row to satisfy FK on payouts.booking_id
    const shift = await ctx.prisma.shift.create({
      data: {
        storeId: DEV_FIXTURE_IDS.sectorVStoreId,
        title: 'Payout Test Shift',
        roleCategory: 'PACKING',
        startTime: new Date(Date.now() + 3600_000),
        endTime: new Date(Date.now() + 7200_000),
        hourlyWagePaise: 10_000n,
        totalWagePaise: 40_000n,
        platformFeePaise: 6_000n,
        gstPaise: 1_080n,
        slotsTotal: 1,
      },
    });

    const booking = await ctx.prisma.shiftBooking.create({
      data: {
        shiftId: shift.id,
        workerId: DEV_FIXTURE_IDS.workerUserId,
        status: 'COMPLETED',
        approvedWagePaise: 40_000n,
      },
    });

    const enqueued = await payoutService.enqueuePayout({
      bookingId: booking.id,
      workerId: DEV_FIXTURE_IDS.workerUserId,
      amountPaise: 40_000n,
      upiVpa: 'worker.test@okicici',
      correlationId: `req_test_${randomUUID()}`,
    });

    const beforePayable = await ctx.prisma.ledgerAccount.findUniqueOrThrow({
      where: {
        ownerId_accountType: {
          ownerId: DEV_FIXTURE_IDS.workerUserId,
          accountType: 'WORKER_PAYABLE',
        },
      },
      select: { balancePaise: true },
    });

    const successRaw = JSON.stringify({
      event: 'TRANSFER_SUCCESS',
      idempotencyKey: enqueued.idempotencyKey,
      gatewayTransferId: `cf_tr_${randomUUID().slice(0, 8)}`,
      utrNumber: 'UTR9988776655',
    });
    const successSig = createHmac('sha256', testEnv.CASHFREE_WEBHOOK_SECRET!)
      .update(successRaw)
      .digest('hex');

    // 3 concurrent TRANSFER_SUCCESS webhooks
    const results = await Promise.all([
      ctx.app.inject({
        method: 'POST',
        url: '/api/v1/webhooks/cashfree/payout',
        headers: { 'content-type': 'application/json', 'x-webhook-signature': successSig },
        payload: successRaw,
      }),
      ctx.app.inject({
        method: 'POST',
        url: '/api/v1/webhooks/cashfree/payout',
        headers: { 'content-type': 'application/json', 'x-webhook-signature': successSig },
        payload: successRaw,
      }),
      ctx.app.inject({
        method: 'POST',
        url: '/api/v1/webhooks/cashfree/payout',
        headers: { 'content-type': 'application/json', 'x-webhook-signature': successSig },
        payload: successRaw,
      }),
    ]);
    expect(results.every((r) => r.statusCode === 200)).toBe(true);

    // Stale TRANSFER_PROCESSING event arriving late must be ignored
    const staleRaw = JSON.stringify({
      event: 'TRANSFER_PROCESSING',
      idempotencyKey: enqueued.idempotencyKey,
    });
    const staleSig = createHmac('sha256', testEnv.CASHFREE_WEBHOOK_SECRET!)
      .update(staleRaw)
      .digest('hex');
    const staleRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/webhooks/cashfree/payout',
      headers: { 'content-type': 'application/json', 'x-webhook-signature': staleSig },
      payload: staleRaw,
    });
    expect(staleRes.statusCode).toBe(200);
    expect(staleRes.json().data.ignored).toBe(true);

    const payoutRow = await ctx.prisma.payout.findUniqueOrThrow({
      where: { id: enqueued.payoutId },
    });
    expect(payoutRow.status).toBe('SUCCESS');
    expect(payoutRow.utrNumber).toBe('UTR9988776655');

    const afterPayable = await ctx.prisma.ledgerAccount.findUniqueOrThrow({
      where: {
        ownerId_accountType: {
          ownerId: DEV_FIXTURE_IDS.workerUserId,
          accountType: 'WORKER_PAYABLE',
        },
      },
      select: { balancePaise: true },
    });
    expect(beforePayable.balancePaise - afterPayable.balancePaise).toBe(40_000n);
  });
});
