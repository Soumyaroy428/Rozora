import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { sendError, sendSuccess } from '../lib/response.js';

export interface HealthDeps {
  checkPostgres: () => Promise<void>;
  checkRedis: () => Promise<void>;
}

export function registerHealthRoutes(app: FastifyInstance, deps: HealthDeps): void {
  const healthHandler = async (req: FastifyRequest, reply: FastifyReply) => {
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
  };

  app.get('/', async (req, reply) => {
    return sendSuccess(req, reply, {
      service: 'rozora-api',
      status: 'ok',
      health: '/health',
    });
  });

  app.get('/api/v1/health', healthHandler);
  app.get('/health', healthHandler);
}
