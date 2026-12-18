import { type PrismaClient } from '@rozora/db';
import { type Redis } from 'ioredis';
import { generateSecret } from 'otplib';
import { describe, expect, it, vi } from 'vitest';
import { buildApp } from '../app.js';
import { type ApiEnv } from '../config/env.js';
import { QrService } from './qr-service.js';

function createMockQrDeps(totpSecret: string) {
  const prisma = {
    store: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'store-1',
        employerId: 'emp-1',
        totpSecret,
      }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({ totpSecret }),
    },
  } as unknown as PrismaClient;

  const redis = {
    set: vi.fn().mockResolvedValue('OK'),
  } as unknown as Redis;

  return { prisma, redis };
}

describe('QR TOTP & CORS preflight regressions', () => {
  it('generates and verifies 6-digit TOTP for legacy hex store secrets containing 0/1/8/9', async () => {
    const legacyHexSecret = '0189abcdef'.repeat(4); // 40 hex chars (invalid Base32)
    const { prisma, redis } = createMockQrDeps(legacyHexSecret);
    const qrService = new QrService(prisma, redis);

    const seed = await qrService.getStoreQrSeed('emp-1', 'store-1');
    expect(seed.totpCode).toMatch(/^\d{6}$/);

    await expect(
      qrService.verifyAndConsumeQrToken({
        storeId: 'store-1',
        bookingId: 'booking-1',
        qrToken: seed.totpCode,
      }),
    ).resolves.toBeUndefined();
  });

  it('generates and verifies 6-digit TOTP for standard Base32 store secrets', async () => {
    const base32Secret = generateSecret();
    const { prisma, redis } = createMockQrDeps(base32Secret);
    const qrService = new QrService(prisma, redis);

    const seed = await qrService.getStoreQrSeed('emp-1', 'store-1');
    expect(seed.totpCode).toMatch(/^\d{6}$/);

    await expect(
      qrService.verifyAndConsumeQrToken({
        storeId: 'store-1',
        bookingId: 'booking-2',
        qrToken: seed.totpCode,
      }),
    ).resolves.toBeUndefined();
  });

  it('allows PATCH in CORS preflight for Vercel origins', async () => {
    const env: ApiEnv = {
      NODE_ENV: 'test',
      PORT: 4000,
      DATABASE_URL: 'postgresql://rozora:rozora@localhost:5432/rozora',
      REDIS_URL: 'redis://localhost:6379',
      SOCKET_CORS_ORIGINS: 'http://localhost:3000',
    };
    const prisma = {
      $queryRaw: vi.fn(),
      $disconnect: vi.fn(),
    } as unknown as PrismaClient;
    const redis = {
      ping: vi.fn(),
      disconnect: vi.fn(),
    } as unknown as Redis;

    const { app } = await buildApp({ env, prisma, redis, logger: false });
    try {
      const res = await app.inject({
        method: 'OPTIONS',
        url: '/api/v1/me',
        headers: {
          origin: 'https://employer-web-alpha.vercel.app',
          'access-control-request-method': 'PATCH',
        },
      });
      expect(res.statusCode).toBe(204);
      expect(res.headers['access-control-allow-methods']).toContain('PATCH');
      expect(res.headers['access-control-allow-origin']).toBe(
        'https://employer-web-alpha.vercel.app',
      );
    } finally {
      await app.close();
    }
  });
});
