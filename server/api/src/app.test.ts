import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { buildApp } from './app.js';
import { loadEnv, type ApiEnv } from './config/env.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('@rozora/api foundation', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    ctx.app.post('/api/v1/_test/validate', async (req, reply) => {
      const schema = z.object({ amountPaise: z.number().int().positive() });
      const parsed = schema.parse(req.body);
      return reply.send({ success: true, data: parsed, error: null, requestId: String(req.id) });
    });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('returns 200 and live Postgres/Redis health on GET /api/v1/health', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
    expect(body.data.postgres).toBe('up');
    expect(body.data.redis).toBe('up');
    expect(body.error).toBeNull();
    expect(body.requestId).toMatch(/^req_/);
    expect(res.headers['x-request-id']).toBe(body.requestId);
  });

  it('preserves incoming x-request-id header in response header and envelope', async () => {
    const res = await ctx.app.inject({
      method: 'GET',
      url: '/api/v1/health',
      headers: { 'x-request-id': 'req_custom_trace_123' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers['x-request-id']).toBe('req_custom_trace_123');
    expect(res.json().requestId).toBe('req_custom_trace_123');
  });

  it('returns 404 NOT_FOUND in standard envelope for unknown routes', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/v1/does-not-exist' });
    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.success).toBe(false);
    expect(body.data).toBeNull();
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.requestId).toMatch(/^req_/);
  });

  it('returns 400 VALIDATION_ERROR in standard envelope on ZodError', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/_test/validate',
      payload: { amountPaise: -50 },
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 503 SERVICE_UNAVAILABLE when a dependency check fails', async () => {
    const failing = await buildApp({
      env: testEnv,
      logger: false,
      healthDeps: {
        checkPostgres: async () => {
          throw new Error('PG_DOWN');
        },
        checkRedis: async () => undefined,
      },
    });
    const res = await failing.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe('SERVICE_UNAVAILABLE');
    await failing.app.close();
  });

  it('fails fast on invalid env without throwing raw secrets', () => {
    expect(() => loadEnv({ DATABASE_URL: '' })).toThrow(/DATABASE_URL/);
  });

  it('allows Rozora Vercel origins and rejects arbitrary third-party Vercel origins', async () => {
    const allowed = await ctx.app.inject({
      method: 'OPTIONS',
      url: '/api/v1/health',
      headers: {
        origin: 'https://rozora-admin.vercel.app',
        'access-control-request-method': 'GET',
      },
    });
    expect(allowed.headers['access-control-allow-origin']).toBe('https://rozora-admin.vercel.app');

    const blocked = await ctx.app.inject({
      method: 'OPTIONS',
      url: '/api/v1/health',
      headers: {
        origin: 'https://evil-attacker.vercel.app',
        'access-control-request-method': 'GET',
      },
    });
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});
