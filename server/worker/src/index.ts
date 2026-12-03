import { createPrismaClient } from '@rozora/db';
import { Redis } from 'ioredis';
import { createUpiPayoutsWorker } from './upi-payouts-worker.js';

export * from './upi-payouts-worker.js';

export const WORKER_SERVICE_NAME = '@rozora/worker';

async function start(): Promise<void> {
  const prisma = createPrismaClient();
  const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: null,
  });

  const worker = createUpiPayoutsWorker(prisma, redis);

  const shutdown = async () => {
    await worker.close();
    await prisma.$disconnect();
    redis.disconnect();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (process.env.NODE_ENV !== 'test' && import.meta.url === `file://${process.argv[1]}`) {
  start().catch((err) => {
    console.error('Failed to start @rozora/worker:', err);
    process.exit(1);
  });
}
