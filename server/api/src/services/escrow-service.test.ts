import { randomUUID } from 'node:crypto';
import { DEV_FIXTURE_IDS, LedgerService } from '@rozora/db';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { EscrowService } from './escrow-service.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('EscrowService & GET /api/v1/employer/wallet', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;
  let escrow: EscrowService;
  let ledger: LedgerService;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
    escrow = new EscrowService(ctx.prisma);
    ledger = new LedgerService(ctx.prisma);
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('holds escrow, settles full shift, and reconciles with zero drift', async () => {
    const shiftId = randomUUID();
    const bookingId = randomUUID();

    await escrow.holdShiftEscrow({
      employerId: DEV_FIXTURE_IDS.employerUserId,
      shiftId,
      totalCostPaise: 47_080n,
    });

    await escrow.settleShiftBooking({
      employerId: DEV_FIXTURE_IDS.employerUserId,
      workerId: DEV_FIXTURE_IDS.workerUserId,
      bookingId,
      totalEscrowPaise: 47_080n,
      workerWagePaise: 40_000n,
      platformFeePaise: 6_000n,
      gstPaise: 1_080n,
    });

    const audit = await ledger.auditAccount(DEV_FIXTURE_IDS.employerWalletAccountId);
    expect(audit.driftPaise).toBe(0n);
  });

  it('supports pro-rata settlement with remainder refunded to employer wallet', async () => {
    const shiftId = randomUUID();
    const bookingId = randomUUID();
    const before = await escrow.getEmployerBalances(DEV_FIXTURE_IDS.employerUserId);

    await escrow.holdShiftEscrow({
      employerId: DEV_FIXTURE_IDS.employerUserId,
      shiftId,
      totalCostPaise: 47_080n,
    });

    await escrow.settleShiftBooking({
      employerId: DEV_FIXTURE_IDS.employerUserId,
      workerId: DEV_FIXTURE_IDS.workerUserId,
      bookingId,
      totalEscrowPaise: 47_080n,
      workerWagePaise: 20_000n,
      platformFeePaise: 3_000n,
      gstPaise: 540n,
    });

    const after = await escrow.getEmployerBalances(DEV_FIXTURE_IDS.employerUserId);
    expect(after.walletBalancePaise).toBe(before.walletBalancePaise - 23_540);
  });

  it('releases full refund on shift cancellation and blocks insufficient wallet with 402', async () => {
    const shiftId = randomUUID();
    const before = await escrow.getEmployerBalances(DEV_FIXTURE_IDS.employerUserId);

    await escrow.holdShiftEscrow({
      employerId: DEV_FIXTURE_IDS.employerUserId,
      shiftId,
      totalCostPaise: 10_000n,
    });
    await escrow.releaseShiftRefund({
      employerId: DEV_FIXTURE_IDS.employerUserId,
      shiftId,
      refundPaise: 10_000n,
    });

    const after = await escrow.getEmployerBalances(DEV_FIXTURE_IDS.employerUserId);
    expect(after.walletBalancePaise).toBe(before.walletBalancePaise);

    await expect(
      escrow.holdShiftEscrow({
        employerId: DEV_FIXTURE_IDS.employerUserId,
        shiftId: randomUUID(),
        totalCostPaise: 999_999_999n,
      }),
    ).rejects.toMatchObject({ statusCode: 402, code: 'INSUFFICIENT_WALLET_BALANCE' });
  });

  it('enforces EMPLOYER RBAC on GET /api/v1/employer/wallet', async () => {
    const employerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.employerUserId,
      role: 'EMPLOYER',
      kycStatus: 'VERIFIED',
    });
    const okRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/employer/wallet',
      headers: { authorization: `Bearer ${employerToken}` },
    });
    expect(okRes.statusCode).toBe(200);
    expect(typeof okRes.json().data.walletBalancePaise).toBe('number');

    const workerToken = await ctx.sessionService.signAccessToken({
      id: DEV_FIXTURE_IDS.workerUserId,
      role: 'WORKER',
      kycStatus: 'VERIFIED',
    });
    const forbiddenRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/employer/wallet',
      headers: { authorization: `Bearer ${workerToken}` },
    });
    expect(forbiddenRes.statusCode).toBe(403);
  });
});
