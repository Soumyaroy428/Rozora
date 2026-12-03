import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { DevSandboxOtpProvider } from '../services/otp-provider.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('POST /api/v1/auth/otp/*', () => {
  const otpProvider = new DevSandboxOtpProvider();
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, otpProvider, logger: false });
    await ctx.app.ready();
  });

  beforeEach(async () => {
    otpProvider.sentOtps.clear();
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
});
