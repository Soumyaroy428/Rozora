import { type FastifyReply, type FastifyRequest } from 'fastify';
import { type Redis } from 'ioredis';
import { describe, expect, it, vi } from 'vitest';
import { createGlobalRateLimitHook } from './rate-limit.js';

function mockReply() {
  const headers: Record<string, string> = {};
  const reply = {
    headers,
    header(name: string, value: string) {
      headers[name] = value;
      return reply;
    },
    code: vi.fn(() => reply),
    send: vi.fn(() => reply),
  };
  return reply as unknown as FastifyReply & { headers: Record<string, string> };
}

describe('createGlobalRateLimitHook', () => {
  it('allows requests under limit and blocks with 429 once exceeded', async () => {
    let count = 0;
    const redis = {
      incr: vi.fn(async () => ++count),
      expire: vi.fn(async () => 1),
    } as unknown as Redis;

    const hook = createGlobalRateLimitHook(redis, { maxRequests: 2, windowSeconds: 60 });
    const req = { id: 'req_1', ip: '127.0.0.1', url: '/api/v1/shifts/open' } as FastifyRequest;

    const r1 = mockReply();
    await hook(req, r1);
    expect(r1.headers['x-ratelimit-remaining']).toBe('1');
    expect(r1.code).not.toHaveBeenCalled();

    const r2 = mockReply();
    await hook(req, r2);
    expect(r2.headers['x-ratelimit-remaining']).toBe('0');
    expect(r2.code).not.toHaveBeenCalled();

    const r3 = mockReply();
    await hook(req, r3);
    expect(r3.headers['retry-after']).toBe('60');
    expect(r3.code).toHaveBeenCalledWith(429);
  });

  it('skips health endpoints and fails open if Redis errors', async () => {
    const redis = {
      incr: vi.fn(async () => {
        throw new Error('REDIS_DOWN');
      }),
      expire: vi.fn(async () => 1),
    } as unknown as Redis;

    const hook = createGlobalRateLimitHook(redis, { maxRequests: 1, windowSeconds: 60 });

    const healthReply = mockReply();
    await hook(
      { id: 'req_h', ip: '127.0.0.1', url: '/api/v1/health' } as FastifyRequest,
      healthReply,
    );
    expect(redis.incr).not.toHaveBeenCalled();

    const apiReply = mockReply();
    await hook({ id: 'req_a', ip: '127.0.0.1', url: '/api/v1/me' } as FastifyRequest, apiReply);
    expect(apiReply.code).not.toHaveBeenCalled();
  });
});
