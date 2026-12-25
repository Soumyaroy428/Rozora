import { type FastifyReply, type FastifyRequest } from 'fastify';
import { type Redis } from 'ioredis';
import { sendError } from './response.js';

export interface RateLimitOptions {
  maxRequests: number;
  windowSeconds: number;
  keyPrefix?: string;
}

export function createGlobalRateLimitHook(redis: Redis, options: RateLimitOptions) {
  const prefix = options.keyPrefix ?? 'rl:api:ip:';

  return async function globalRateLimit(req: FastifyRequest, reply: FastifyReply) {
    const path = req.url.split('?')[0];
    if (path === '/' || path === '/health' || path === '/api/v1/health') {
      return;
    }

    const key = `${prefix}${req.ip}`;
    try {
      const count = await redis.incr(key);
      if (count === 1) {
        await redis.expire(key, options.windowSeconds);
      }

      const remaining = Math.max(0, options.maxRequests - count);
      reply.header('x-ratelimit-limit', String(options.maxRequests));
      reply.header('x-ratelimit-remaining', String(remaining));

      if (count > options.maxRequests) {
        reply.header('retry-after', String(options.windowSeconds));
        return sendError(
          req,
          reply,
          429,
          'RATE_LIMITED',
          'Too many requests. Please wait a moment and try again.',
        );
      }
    } catch {
      // Fail open if Redis is temporarily unavailable
    }
  };
}
