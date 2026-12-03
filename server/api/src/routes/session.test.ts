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

describe('RS256 Session Lifecycle & Refresh Rotation', () => {
  const otpProvider = new DevSandboxOtpProvider();
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, otpProvider, logger: false });
    await ctx.app.ready();
  });

  beforeEach(async () => {
    otpProvider.sentOtps.clear();
    const keys = await ctx.redis.keys('rt:family:*');
    const otpKeys = await ctx.redis.keys('otp:*');
    const rlKeys = await ctx.redis.keys('rl:otp:*');
    if (keys.length + otpKeys.length + rlKeys.length > 0) {
      await ctx.redis.del(...keys, ...otpKeys, ...rlKeys);
    }
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  async function loginSeededWorker() {
    const phone = '+919000000002';
    await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/send',
      payload: { phone, role: 'WORKER' },
    });
    const otp = otpProvider.sentOtps.get(phone)!;
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/otp/verify',
      payload: { phone, otp },
    });
    return res.json().data as {
      accessToken: string;
      refreshToken: string;
      user: { id: string; role: string; kycStatus: string };
    };
  }

  it('issues valid RS256 accessToken and rotating refreshToken on OTP verify', async () => {
    const session = await loginSeededWorker();
    expect(session.accessToken).toBeTruthy();
    expect(session.refreshToken).toMatch(/^rt_/);

    const claims = await ctx.sessionService.verifyAccessToken(session.accessToken);
    expect(claims.sub).toBe(session.user.id);
    expect(claims.role).toBe('WORKER');
    expect(claims.jti).toBeTruthy();
  });

  it('rotates refresh token and revokes entire family on replay attack', async () => {
    const initial = await loginSeededWorker();

    // Legitimate rotation
    const rotatedRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      payload: { refreshToken: initial.refreshToken },
    });
    expect(rotatedRes.statusCode).toBe(200);
    const rotated = rotatedRes.json().data as { accessToken: string; refreshToken: string };
    expect(rotated.refreshToken).not.toBe(initial.refreshToken);

    // Replay of old refreshToken must fail AND revoke the family
    const replayRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      payload: { refreshToken: initial.refreshToken },
    });
    expect(replayRes.statusCode).toBe(401);
    expect(replayRes.json().error.code).toBe('REFRESH_TOKEN_REUSE_DETECTED');

    // Newer token in the same family must now also be revoked
    const afterRevokeRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      payload: { refreshToken: rotated.refreshToken },
    });
    expect(afterRevokeRes.statusCode).toBe(401);
    expect(afterRevokeRes.json().error.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('revokes session family on POST /api/v1/auth/logout', async () => {
    const session = await loginSeededWorker();

    const logoutRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
      payload: { refreshToken: session.refreshToken },
    });
    expect(logoutRes.statusCode).toBe(200);
    expect(logoutRes.json().data.loggedOut).toBe(true);

    const refreshAfterLogout = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      payload: { refreshToken: session.refreshToken },
    });
    expect(refreshAfterLogout.statusCode).toBe(401);
  });
});
