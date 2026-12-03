import { createHmac, randomUUID } from 'node:crypto';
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
  CASHFREE_WEBHOOK_SECRET: 'whsec_test_cashfree_secret',
  RAZORPAY_WEBHOOK_SECRET: 'whsec_test_razorpay_secret',
};

describe('Pay-In Top-Up & Verified Webhooks', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('initiates sandbox top-up order for EMPLOYER with Idempotency-Key', async () => {
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/wallet/topup',
      headers: {
        authorization: `Bearer ${employerToken}`,
        'idempotency-key': randomUUID(),
      },
      payload: { amountPaise: 100_000 },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().data.status).toBe('INITIATED');
    expect(res.json().data.amountPaise).toBe(100_000);
  });

  it('rejects forged webhook signature with 401 WEBHOOK_SIGNATURE_INVALID', async () => {
    const raw = JSON.stringify({
      event: 'PAYMENT_SUCCESS',
      gatewayPaymentId: `cf_forged_${randomUUID()}`,
      employerId: DEV_FIXTURE_IDS.employerUserId,
      amountPaise: 50_000,
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/webhooks/cashfree/payin',
      headers: {
        'content-type': 'application/json',
        'x-webhook-signature': 'invalid_signature',
      },
      payload: raw,
    });

    expect(res.statusCode).toBe(401);
    expect(res.json().error.code).toBe('WEBHOOK_SIGNATURE_INVALID');
  });

  it('credits EMPLOYER_WALLET exactly once across 3 concurrent duplicate webhooks', async () => {
    const paymentId = `cf_pay_${randomUUID()}`;
    const raw = JSON.stringify({
      event: 'PAYMENT_SUCCESS',
      gatewayPaymentId: paymentId,
      employerId: DEV_FIXTURE_IDS.employerUserId,
      amountPaise: 25_000,
    });
    const sig = createHmac('sha256', testEnv.CASHFREE_WEBHOOK_SECRET!).update(raw).digest('hex');

    const before = await ctx.prisma.ledgerAccount.findUniqueOrThrow({
      where: { id: DEV_FIXTURE_IDS.employerWalletAccountId },
      select: { balancePaise: true },
    });

    const responses = await Promise.all([
      ctx.app.inject({
        method: 'POST',
        url: '/api/v1/webhooks/cashfree/payin',
        headers: { 'content-type': 'application/json', 'x-webhook-signature': sig },
        payload: raw,
      }),
      ctx.app.inject({
        method: 'POST',
        url: '/api/v1/webhooks/cashfree/payin',
        headers: { 'content-type': 'application/json', 'x-webhook-signature': sig },
        payload: raw,
      }),
      ctx.app.inject({
        method: 'POST',
        url: '/api/v1/webhooks/cashfree/payin',
        headers: { 'content-type': 'application/json', 'x-webhook-signature': sig },
        payload: raw,
      }),
    ]);

    expect(responses.every((r) => r.statusCode === 200)).toBe(true);

    const after = await ctx.prisma.ledgerAccount.findUniqueOrThrow({
      where: { id: DEV_FIXTURE_IDS.employerWalletAccountId },
      select: { balancePaise: true },
    });

    expect(after.balancePaise - before.balancePaise).toBe(25_000n);
  });
});
