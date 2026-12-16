import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { DevSandboxEmailOtpProvider, DevSandboxOtpProvider } from '../services/otp-provider.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('POST /api/v1/auth/otp/*', () => {
  const otpProvider = new DevSandboxOtpProvider();
  const emailOtpProvider = new DevSandboxEmailOtpProvider();
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, otpProvider, emailOtpProvider, logger: false });
    await ctx.app.ready();
  });

  beforeEach(async () => {
    otpProvider.sentOtps.clear();
    emailOtpProvider.sentOtps.clear();
    const keys = await ctx.redis.keys('otp:*');
    const rlKeys = await ctx.redis.keys('rl:otp:*');
    if (keys.length + rlKeys.length > 0) {
      await ctx.redis.del(...keys, ...rlKeys);
    }
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('sends OTP, verifies once, and rejects replay of the same OTP', async () => {
    const phone = '+919000000002'; // Seeded worker
    const sendRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/send',
      payload: { phone, role: 'WORKER' },
    });
    expect(sendRes.statusCode).toBe(200);
    expect(sendRes.json().data.otpSent).toBe(true);

    const otp = otpProvider.sentOtps.get(phone);
    expect(otp).toMatch(/^\d{6}$/);

    const verifyRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { phone, otp },
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().data.user.phone).toBe(phone);
    expect(verifyRes.json().data.user.role).toBe('WORKER');

    // Replay must fail
    const replayRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { phone, otp },
    });
    expect(replayRes.statusCode).toBe(401);
    expect(replayRes.json().error.code).toBe('OTP_EXPIRED_OR_INVALID');
  });

  it('enforces max 3 verification attempts and invalidates challenge', async () => {
    const phone = '+919888888801';
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/send',
      payload: { phone, role: 'WORKER' },
    });
    const correctOtp = otpProvider.sentOtps.get(phone)!;
    const wrongOtp = correctOtp === '000000' ? '999999' : '000000';

    for (let i = 0; i < 2; i += 1) {
      const bad = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/auth/otp/verify',
        payload: { phone, otp: wrongOtp },
      });
      expect(bad.statusCode).toBe(401);
      expect(bad.json().error.code).toBe('OTP_INVALID');
    }

    // 3rd wrong attempt triggers lockout & deletes challenge
    const locked = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { phone, otp: wrongOtp },
    });
    expect(locked.statusCode).toBe(429);
    expect(locked.json().error.code).toBe('OTP_MAX_ATTEMPTS_EXCEEDED');

    // Subsequent attempt even with the correct OTP must fail
    const afterLock = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { phone, otp: correctOtp },
    });
    expect(afterLock.statusCode).toBe(401);
  });

  it('enforces per-phone (3/10m) rate limit', async () => {
    const phone = '+919888888802';
    for (let i = 0; i < 3; i += 1) {
      const ok = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/auth/otp/send',
        payload: { phone, role: 'WORKER' },
      });
      expect(ok.statusCode).toBe(200);
    }

    const blocked = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/send',
      payload: { phone, role: 'WORKER' },
    });
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe('RATE_LIMITED');
  });

  it('rejects ADMIN role on public OTP signup', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/send',
      payload: { phone: '+919888888803', role: 'ADMIN' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('sends and verifies email OTP, creating a new account on first verify', async () => {
    const email = 'new.worker@example.com';
    const sendRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/send',
      payload: { email, role: 'WORKER' },
    });
    expect(sendRes.statusCode).toBe(200);
    const otp = emailOtpProvider.sentOtps.get(email);
    expect(otp).toMatch(/^\d{6}$/);

    const verifyRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { email, otp },
    });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.json().data.user.email).toBe(email);
    expect(verifyRes.json().data.user.role).toBe('WORKER');

    // Replay must fail for email challenges too
    const replayRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { email, otp },
    });
    expect(replayRes.statusCode).toBe(401);
    expect(replayRes.json().error.code).toBe('OTP_EXPIRED_OR_INVALID');
  });

  it('keeps the stored role when an existing user signs in via the other channel', async () => {
    // Seeded worker (+919000000002) links an email, then signs in by email.
    const phone = '+919000000002';
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/send',
      payload: { phone, role: 'WORKER' },
    });
    const phoneOtp = otpProvider.sentOtps.get(phone)!;
    const login = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { phone, otp: phoneOtp },
    });
    const token = login.json().data.accessToken as string;

    const linkEmail = 'worker.linked@example.com';
    const linkSend = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/email/link/send',
      headers: { authorization: `Bearer ${token}` },
      payload: { email: linkEmail },
    });
    expect(linkSend.statusCode).toBe(200);
    const linkOtp = emailOtpProvider.sentOtps.get(linkEmail)!;

    const linkRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/email/link/verify',
      headers: { authorization: `Bearer ${token}` },
      payload: { email: linkEmail, otp: linkOtp },
    });
    expect(linkRes.statusCode).toBe(200);
    expect(linkRes.json().data.user.email).toBe(linkEmail);
    expect(linkRes.json().data.user.phone).toBe(phone);

    // Email login now resolves to the same account/role (an EMPLOYER-role
    // request must not switch a WORKER account).
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/send',
      payload: { email: linkEmail, role: 'EMPLOYER' },
    });
    const emailOtp = emailOtpProvider.sentOtps.get(linkEmail)!;
    const emailLogin = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { email: linkEmail, otp: emailOtp },
    });
    expect(emailLogin.statusCode).toBe(200);
    expect(emailLogin.json().data.user.id).toBe(login.json().data.user.id);
    expect(emailLogin.json().data.user.role).toBe('WORKER');

    // Linking an email owned by another account is rejected.
    const otherLogin = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/send',
      payload: { email: 'second.worker@example.com', role: 'WORKER' },
    });
    expect(otherLogin.statusCode).toBe(200);
    const otherOtp = emailOtpProvider.sentOtps.get('second.worker@example.com')!;
    const otherSession = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { email: 'second.worker@example.com', otp: otherOtp },
    });
    const otherToken = otherSession.json().data.accessToken as string;
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/email/link/send',
      headers: { authorization: `Bearer ${otherToken}` },
      payload: { email: linkEmail },
    });
    const conflictOtp = emailOtpProvider.sentOtps.get(linkEmail)!;
    // Re-request overwrites the stored code; fetch the fresh one via a new send.
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/email/link/send',
      headers: { authorization: `Bearer ${otherToken}` },
      payload: { email: linkEmail },
    });
    const freshOtp = emailOtpProvider.sentOtps.get(linkEmail)!;
    void conflictOtp;
    const conflict = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/email/link/verify',
      headers: { authorization: `Bearer ${otherToken}` },
      payload: { email: linkEmail, otp: freshOtp },
    });
    expect(conflict.statusCode).toBe(409);
    expect(conflict.json().error.code).toBe('EMAIL_ALREADY_IN_USE');
  });
});
