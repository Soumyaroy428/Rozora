import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { NotificationService } from './notification-service.js';

const testEnv: ApiEnv = {
  NODE_ENV: 'test',
  PORT: 4000,
  DATABASE_URL: 'postgresql://rozora:rozora_dev_password@localhost:5432/rozora_db?schema=public',
  REDIS_URL: 'redis://localhost:6379',
  SOCKET_CORS_ORIGINS: 'http://localhost:3000,http://localhost:3001',
};

describe('CP-33 Notification Pipeline', () => {
  let ctx: Awaited<ReturnType<typeof buildApp>>;

  beforeAll(async () => {
    ctx = await buildApp({ env: testEnv, logger: false });
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(async () => {
    await ctx.redis.flushdb();
  });

  it('enqueues notifications to Redis and lists them for the user', async () => {
    const service = new NotificationService(ctx.redis);
    const created = await service.enqueue({
      userId: 'user-1',
      channel: 'PUSH',
      title: 'Shift Confirmed',
      body: 'Your shift at Sector V starts at 9:00 AM',
    });

    const list = await service.listForUser('user-1');
    expect(list).toHaveLength(1);
    expect(list[0]?.id).toBe(created.id);

    const queuedLen = await ctx.redis.llen('queue:notifications');
    expect(queuedLen).toBe(1);
  });
});
