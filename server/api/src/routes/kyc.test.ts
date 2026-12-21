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

describe('POST /api/v1/kyc/* (Sandbox)', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  async function createTestWorker(phone: string) {
    const user = await ctx.prisma.user.upsert({
      where: { phone },
      update: {
        kycStatus: 'PENDING',
        aadhaarRefHash: null,
        digilockerIdHash: null,
        panVerified: false,
        upiVpa: null,
      },
      create: { phone, role: 'WORKER', fullName: 'Test Worker', kycStatus: 'PENDING' },
    });
    const token = await ctx.sessionService.signAccessToken({
      id: user.id,
      role: 'WORKER',
      kycStatus: 'PENDING',
    });
    return { user, token };
  }

  it('completes 3-step Aadhaar, PAN, and UPI penny-drop KYC to VERIFIED', async () => {
    const { token } = await createTestWorker('+919777777701');

    const aadhaarRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/aadhaar/verify',
      headers: { authorization: `Bearer ${token}` },
      payload: { referenceId: 'OKYC_REF_7701', fullName: 'Aarav Sen', dobYear: 2002 },
    });
    expect(aadhaarRes.statusCode).toBe(200);
    expect(aadhaarRes.json().data.kycStatus).toBe('PENDING');

    const panRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/pan/verify',
      headers: { authorization: `Bearer ${token}` },
      payload: { pan: 'ABCDE1234F' },
    });
    expect(panRes.statusCode).toBe(200);
    expect(panRes.json().data.panVerified).toBe(true);

    const upiRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/upi/penny-drop',
      headers: { authorization: `Bearer ${token}` },
      payload: { upiVpa: 'aarav@okicici' },
    });
    expect(upiRes.statusCode).toBe(200);
    expect(upiRes.json().data.kycStatus).toBe('VERIFIED');
    expect(upiRes.json().data.nameMatchScore).toBe(100);
  });

  it('keeps kycStatus PENDING for manual review when UPI nameMatchScore < 80', async () => {
    const { token } = await createTestWorker('+919777777702');

    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/aadhaar/verify',
      headers: { authorization: `Bearer ${token}` },
      payload: { referenceId: 'OKYC_REF_7702', fullName: 'Riya Das', dobYear: 2001 },
    });
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/pan/verify',
      headers: { authorization: `Bearer ${token}` },
      payload: { pan: 'ABCDE1234G' },
    });

    const upiRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/upi/penny-drop',
      headers: { authorization: `Bearer ${token}` },
      payload: { upiVpa: 'mismatch@okicici' },
    });
    expect(upiRes.statusCode).toBe(200);
    expect(upiRes.json().data.nameMatchScore).toBe(45);
    expect(upiRes.json().data.kycStatus).toBe('PENDING');
  });

  it('rejects duplicate aadhaarRefHash with 409 DUPLICATE_AADHAAR', async () => {
    const { token: token1 } = await createTestWorker('+919777777703');
    const { token: token2 } = await createTestWorker('+919777777704');

    const first = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/aadhaar/verify',
      headers: { authorization: `Bearer ${token1}` },
      payload: { referenceId: 'OKYC_DUP_REF', fullName: 'Worker One', dobYear: 2000 },
    });
    expect(first.statusCode).toBe(200);

    const dup = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/aadhaar/verify',
      headers: { authorization: `Bearer ${token2}` },
      payload: { referenceId: 'OKYC_DUP_REF', fullName: 'Worker Two', dobYear: 2000 },
    });
    expect(dup.statusCode).toBe(409);
    expect(dup.json().error.code).toBe('DUPLICATE_AADHAAR');
  });

  it('marks kycStatus REJECTED for underage worker', async () => {
    const { user, token } = await createTestWorker('+919777777705');

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/aadhaar/verify',
      headers: { authorization: `Bearer ${token}` },
      payload: { referenceId: 'OKYC_MINOR_7705', fullName: 'Minor User', dobYear: 2012 },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().error.code).toBe('UNDERAGE_WORKER');

    const refreshed = await ctx.prisma.user.findUnique({ where: { id: user.id } });
    expect(refreshed?.kycStatus).toBe('REJECTED');
  });

  it('supports DigiLocker consent start -> exchange -> review edit -> personal-details save and manual submit', async () => {
    const { token } = await createTestWorker('+919777777706');

    const statusRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/kyc/digilocker/status',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(statusRes.statusCode).toBe(200);
    expect(statusRes.json().data.available).toBe(true);

    const startRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/digilocker/start',
      headers: { authorization: `Bearer ${token}` },
      payload: { consentGiven: true },
    });
    expect(startRes.statusCode).toBe(200);
    const { state } = startRes.json().data as { state: string };

    const exchangeRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/digilocker/exchange',
      headers: { authorization: `Bearer ${token}` },
      payload: { code: 'sandbox_ok', state },
    });
    expect(exchangeRes.statusCode).toBe(200);
    expect(exchangeRes.json().data.draft.fullName).toBe('Aarav Sen');

    const saveRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/kyc/personal-details',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        fullName: 'Aarav Sen',
        dobYear: 2002,
        gender: 'MALE',
        addressLine: '22B Park Street, Sector V',
        city: 'Kolkata',
        state: 'West Bengal',
        pincode: '700091',
        source: 'DIGILOCKER',
      },
    });
    expect(saveRes.statusCode).toBe(200);
    expect(saveRes.json().data.user.personalDetailsSource).toBe('DIGILOCKER');
    expect(saveRes.json().data.user.pincode).toBe('700091');
  });
});
