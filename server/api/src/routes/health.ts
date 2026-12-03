import type { FastifyInstance } from 'fastify';
import { sendError, sendSuccess } from '../lib/response.js';

export interface HealthDeps {
  checkPostgres: () => Promise<void>;
  checkRedis: () => Promise<void>;
}

export function registerHealthRoutes(app: FastifyInstance, deps: HealthDeps): void {
  app.get('/api/v1/health', async (req, reply) => {
    const [pgResult, redisResult] = await Promise.allSettled([
      deps.checkPostgres(),
      deps.checkRedis(),
    ]);

    const postgres = pgResult.status === 'fulfilled' ? 'up' : 'down';
    const redis = redisResult.status === 'fulfilled' ? 'up' : 'down';

    if (postgres === 'down' || redis === 'down') {
      return sendError(
        req,
        reply,
        503,
        'SERVICE_UNAVAILABLE',
        `Dependency health check failed (postgres=${postgres}, redis=${redis})`,
      );
    }

    return sendSuccess(req, reply, {
      status: 'ok',
      postgres,
      redis,
      timestamp: new Date().toISOString(),
    });
  });
}
