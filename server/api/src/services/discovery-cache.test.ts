import { type PrismaClient } from '@rozora/db';
import { type Redis } from 'ioredis';
import { describe, expect, it, vi } from 'vitest';
import { DiscoveryService, OPEN_SHIFTS_CACHE_KEY } from './discovery-service.js';

describe('DiscoveryService open shifts Redis cache', () => {
  const sampleRow = {
    id: '00000000-0000-4000-8000-000000000001',
    store_id: '00000000-0000-4000-8000-000000000002',
    store_name: 'Demo Hub',
    hub_slug: 'kolkata-sector-v',
    title: 'Event Helper',
    role_category: 'EVENTS',
    min_trust_tier: 0,
    micro_sop: ['Check in on time'],
    start_time: new Date('2026-12-30T10:00:00Z'),
    end_time: new Date('2026-12-30T14:00:00Z'),
    hourly_wage_paise: 15000n,
    total_wage_paise: 60000n,
    distance_m: 1200,
    slots_remaining: 3,
  };

  it('caches open shifts in Redis on miss and serves cached value on hit', async () => {
    const store = new Map<string, string>();
    const redis = {
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      set: vi.fn(async (k: string, v: string) => {
        store.set(k, v);
        return 'OK';
      }),
    } as unknown as Redis;
    const prisma = {
      $queryRaw: vi.fn(async () => [sampleRow]),
    } as unknown as PrismaClient;

    const svc = new DiscoveryService(prisma, redis);

    const first = await svc.findOpenShifts('worker-1');
    expect(first).toHaveLength(1);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(redis.set).toHaveBeenCalledWith(OPEN_SHIFTS_CACHE_KEY, expect.any(String), 'EX', 45);

    const second = await svc.findOpenShifts('worker-2');
    expect(second).toHaveLength(1);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('falls back to Postgres when Redis throws', async () => {
    const redis = {
      get: vi.fn(async () => {
        throw new Error('REDIS_DOWN');
      }),
      set: vi.fn(async () => {
        throw new Error('REDIS_DOWN');
      }),
    } as unknown as Redis;
    const prisma = {
      $queryRaw: vi.fn(async () => [sampleRow]),
    } as unknown as PrismaClient;

    const svc = new DiscoveryService(prisma, redis);
    const result = await svc.findOpenShifts('worker-1');
    expect(result).toHaveLength(1);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });
});
