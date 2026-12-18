import { type PrismaClient } from '@rozora/db';
import { type Redis } from 'ioredis';
import { generateSync, verifySync } from 'otplib';
import { AppError } from '../lib/errors.js';
import { assertStoreOwnership } from '../middleware/auth.js';

const TOTP_STEP_SECONDS = 30;
const REPLAY_TTL_SECONDS = 90;

/**
 * Normalize stored TOTP secrets for otplib v13. New stores save Base32;
 * legacy stores created before Base32 generation saved 40-char hex strings.
 */
export function normalizeTotpSecret(secret: string): string | Uint8Array {
  const trimmed = secret.trim();
  if (/^[A-Z2-7]+=*$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^[0-9a-f]+$/i.test(trimmed) && trimmed.length % 2 === 0) {
    return Uint8Array.from(Buffer.from(trimmed, 'hex'));
  }
  return trimmed;
}

export class QrService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis,
  ) {}

  async getStoreQrSeed(
    employerId: string,
    storeId: string,
  ): Promise<{ storeId: string; totpCode: string; stepSeconds: number; expiresAt: string }> {
    await assertStoreOwnership(this.prisma, storeId, employerId);

    const store = await this.prisma.store.findUniqueOrThrow({
      where: { id: storeId },
      select: { totpSecret: true },
    });

    const totpCode = generateSync({
      secret: normalizeTotpSecret(store.totpSecret),
      period: TOTP_STEP_SECONDS,
    });

    const nowSec = Math.floor(Date.now() / 1000);
    const nextBoundarySec = (Math.floor(nowSec / TOTP_STEP_SECONDS) + 1) * TOTP_STEP_SECONDS;

    return {
      storeId,
      totpCode,
      stepSeconds: TOTP_STEP_SECONDS,
      expiresAt: new Date(nextBoundarySec * 1000).toISOString(),
    };
  }

  async verifyAndConsumeQrToken(input: {
    storeId: string;
    bookingId: string;
    qrToken: string;
  }): Promise<void> {
    const store = await this.prisma.store.findUnique({
      where: { id: input.storeId },
      select: { totpSecret: true },
    });

    if (!store) {
      throw new AppError(404, 'STORE_NOT_FOUND', 'Store not found');
    }

    const result = verifySync({
      secret: normalizeTotpSecret(store.totpSecret),
      token: input.qrToken,
      period: TOTP_STEP_SECONDS,
      epochTolerance: TOTP_STEP_SECONDS, // ±1 step (max 60s)
    });

    if (!result.valid) {
      throw new AppError(422, 'EXPIRED_QR_TOKEN', 'QR token is invalid or expired');
    }

    // Single-use replay protection within the 60s TOTP window
    const replayKey = `qr:used:${input.bookingId}:${input.qrToken}`;
    const locked = await this.redis.set(replayKey, '1', 'EX', REPLAY_TTL_SECONDS, 'NX');
    if (locked !== 'OK') {
      throw new AppError(422, 'QR_TOKEN_REPLAYED', 'QR token has already been used');
    }
  }
}
