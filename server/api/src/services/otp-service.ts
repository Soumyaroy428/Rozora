import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { type KycStatus, type PrismaClient, type UserRole } from '@rozora/db';
import { type Redis } from 'ioredis';
import { AppError } from '../lib/errors.js';
import { type OtpProvider } from './otp-provider.js';

const OTP_TTL_SECONDS = 300; // 5 minutes (AUTH.md)
const MAX_VERIFY_ATTEMPTS = 3;
const PHONE_LIMIT_MAX = 3;
const PHONE_LIMIT_WINDOW_SEC = 600; // 10 minutes
const IP_LIMIT_MAX = 10;
const IP_LIMIT_WINDOW_SEC = 3600; // 1 hour

interface StoredOtpChallenge {
  hash: string;
  role: 'WORKER' | 'EMPLOYER';
  attempts: number;
}

export interface VerifiedOtpUser {
  id: string;
  role: UserRole;
  kycStatus: KycStatus;
  phone: string;
}

export class OtpService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis,
    private readonly otpProvider: OtpProvider,
    private readonly pepper = 'rozora-otp-pepper',
  ) {}

  private hashOtp(phone: string, otp: string): string {
    return createHash('sha256').update(`${this.pepper}:${phone}:${otp}`).digest('hex');
  }

  private async enforceRateLimit(key: string, max: number, windowSeconds: number): Promise<void> {
    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, windowSeconds);
    }
    if (count > max) {
      const ttl = await this.redis.ttl(key);
      throw new AppError(
        429,
        'RATE_LIMITED',
        `Too many OTP requests. Retry after ${Math.max(ttl, 1)} seconds.`,
      );
    }
  }

  async sendOtp(
    phone: string,
    role: 'WORKER' | 'EMPLOYER',
    clientIp: string,
  ): Promise<{ otpSent: true; retryAfterSeconds: number }> {
    await this.enforceRateLimit(`rl:otp:phone:${phone}`, PHONE_LIMIT_MAX, PHONE_LIMIT_WINDOW_SEC);
    await this.enforceRateLimit(`rl:otp:ip:${clientIp}`, IP_LIMIT_MAX, IP_LIMIT_WINDOW_SEC);

    const otp = String(randomInt(100000, 1000000));
    const challenge: StoredOtpChallenge = {
      hash: this.hashOtp(phone, otp),
      role,
      attempts: 0,
    };

    await this.redis.set(
      `otp:challenge:${phone}`,
      JSON.stringify(challenge),
      'EX',
      OTP_TTL_SECONDS,
    );

    await this.otpProvider.sendOtp(phone, otp);
    return { otpSent: true, retryAfterSeconds: 30 };
  }

  async verifyOtp(phone: string, otp: string): Promise<VerifiedOtpUser> {
    const key = `otp:challenge:${phone}`;
    const raw = await this.redis.get(key);
    if (!raw) {
      throw new AppError(401, 'OTP_EXPIRED_OR_INVALID', 'OTP has expired or was not requested');
    }

    const challenge = JSON.parse(raw) as StoredOtpChallenge;
    const expectedBuf = Buffer.from(challenge.hash, 'hex');
    const actualBuf = Buffer.from(this.hashOtp(phone, otp), 'hex');

    const isMatch =
      expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);

    if (!isMatch) {
      const nextAttempts = challenge.attempts + 1;
      if (nextAttempts >= MAX_VERIFY_ATTEMPTS) {
        await this.redis.del(key);
        throw new AppError(
          429,
          'OTP_MAX_ATTEMPTS_EXCEEDED',
          'Maximum OTP verification attempts exceeded. Request a new OTP.',
        );
      }

      const remainingTtl = await this.redis.ttl(key);
      const updated: StoredOtpChallenge = { ...challenge, attempts: nextAttempts };
      await this.redis.set(
        key,
        JSON.stringify(updated),
        'EX',
        remainingTtl > 0 ? remainingTtl : OTP_TTL_SECONDS,
      );
      throw new AppError(401, 'OTP_INVALID', 'Invalid OTP code');
    }

    // Single-use: delete challenge immediately upon match
    await this.redis.del(key);

    const existing = await this.prisma.user.findUnique({
      where: { phone },
      select: { id: true, role: true, kycStatus: true, phone: true },
    });

    if (existing) {
      return existing;
    }

    return this.prisma.user.create({
      data: {
        phone,
        role: challenge.role,
        fullName: 'Rozora User',
      },
      select: { id: true, role: true, kycStatus: true, phone: true },
    });
  }
}
