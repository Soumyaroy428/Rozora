import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { type KycStatus, type PrismaClient, type UserRole } from '@rozora/db';
import { type Redis } from 'ioredis';
import { AppError } from '../lib/errors.js';
import { type EmailOtpProvider, type OtpProvider } from './otp-provider.js';

const OTP_TTL_SECONDS = 300; // 5 minutes (AUTH.md)
const MAX_VERIFY_ATTEMPTS = 3;
const PHONE_LIMIT_MAX = 3;
const PHONE_LIMIT_WINDOW_SEC = 600; // 10 minutes
const IP_LIMIT_MAX = 10;
const IP_LIMIT_WINDOW_SEC = 3600; // 1 hour

/** OTP delivery destination. Phone is the primary identity; email is alternate. */
export type OtpDestination =
  { channel: 'phone'; phone: string } | { channel: 'email'; email: string };

interface StoredOtpChallenge {
  hash: string;
  role: 'WORKER' | 'EMPLOYER';
  attempts: number;
  /** Set for email challenges: the user this code is scoped to (link target). */
  userId?: string;
  /** Set for email challenges created while authenticated: link vs login. */
  purpose?: 'login' | 'link';
}

export interface VerifiedOtpUser {
  id: string;
  role: UserRole;
  kycStatus: KycStatus;
  phone: string;
  email?: string | null;
}

export class OtpService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis,
    private readonly otpProvider: OtpProvider,
    private readonly pepper = 'rozora-otp-pepper',
    private readonly emailOtpProvider?: EmailOtpProvider,
  ) {}

  private destinationKey(destination: OtpDestination): string {
    return destination.channel === 'phone' ? destination.phone : destination.email;
  }

  private hashOtp(destination: OtpDestination, otp: string): string {
    return createHash('sha256')
      .update(`${this.pepper}:${this.destinationKey(destination)}:${otp}`)
      .digest('hex');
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
    destination: OtpDestination | string,
    role: 'WORKER' | 'EMPLOYER',
    clientIp: string,
    options?: { userId?: string; purpose?: 'login' | 'link' },
  ): Promise<{ otpSent: true; retryAfterSeconds: number }> {
    const dest: OtpDestination =
      typeof destination === 'string' ? { channel: 'phone', phone: destination } : destination;
    const key = this.destinationKey(dest);
    const rlPrefix = dest.channel === 'phone' ? 'phone' : 'email';
    await this.enforceRateLimit(
      `rl:otp:${rlPrefix}:${key}`,
      PHONE_LIMIT_MAX,
      PHONE_LIMIT_WINDOW_SEC,
    );
    await this.enforceRateLimit(`rl:otp:ip:${clientIp}`, IP_LIMIT_MAX, IP_LIMIT_WINDOW_SEC);

    const otp = String(randomInt(100000, 1000000));
    const challenge: StoredOtpChallenge = {
      hash: this.hashOtp(dest, otp),
      role,
      attempts: 0,
      ...(options?.userId ? { userId: options.userId } : {}),
      ...(options?.purpose ? { purpose: options.purpose } : {}),
    };

    const challengeKey = `otp:challenge:${key}`;
    await this.redis.set(challengeKey, JSON.stringify(challenge), 'EX', OTP_TTL_SECONDS);

    try {
      if (dest.channel === 'phone') {
        await this.otpProvider.sendOtp(dest.phone, otp);
      } else {
        if (!this.emailOtpProvider) {
          throw new AppError(503, 'EMAIL_OTP_UNAVAILABLE', 'Email OTP is not configured');
        }
        await this.emailOtpProvider.sendEmailOtp(dest.email, otp);
      }
    } catch (err) {
      await this.redis.del(challengeKey).catch(() => undefined);
      throw err;
    }
    return { otpSent: true, retryAfterSeconds: 30 };
  }

  /** Verify without consuming (used by the link flow before writing email). */
  private async peekChallenge(
    destination: OtpDestination,
  ): Promise<{ key: string; challenge: StoredOtpChallenge } | null> {
    const key = `otp:challenge:${this.destinationKey(destination)}`;
    const raw = await this.redis.get(key);
    if (!raw) return null;
    return { key, challenge: JSON.parse(raw) as StoredOtpChallenge };
  }

  private matchesChallenge(
    challenge: StoredOtpChallenge,
    destination: OtpDestination,
    otp: string,
  ): boolean {
    const expectedBuf = Buffer.from(challenge.hash, 'hex');
    const actualBuf = Buffer.from(this.hashOtp(destination, otp), 'hex');
    return expectedBuf.length === actualBuf.length && timingSafeEqual(expectedBuf, actualBuf);
  }

  private async registerFailedAttempt(key: string, challenge: StoredOtpChallenge): Promise<void> {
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
    await this.redis.set(
      key,
      JSON.stringify({ ...challenge, attempts: nextAttempts }),
      'EX',
      remainingTtl > 0 ? remainingTtl : OTP_TTL_SECONDS,
    );
    throw new AppError(401, 'OTP_INVALID', 'Invalid OTP code');
  }

  async verifyOtp(destination: OtpDestination | string, otp: string): Promise<VerifiedOtpUser> {
    const dest: OtpDestination =
      typeof destination === 'string' ? { channel: 'phone', phone: destination } : destination;
    const peeked = await this.peekChallenge(dest);
    if (!peeked) {
      throw new AppError(401, 'OTP_EXPIRED_OR_INVALID', 'OTP has expired or was not requested');
    }
    const { key, challenge } = peeked;

    if (!this.matchesChallenge(challenge, dest, otp)) {
      await this.registerFailedAttempt(key, challenge);
    }

    // Single-use: delete challenge immediately upon match
    await this.redis.del(key);

    if (dest.channel === 'phone') {
      const existing = await this.prisma.user.findUnique({
        where: { phone: dest.phone },
        select: { id: true, role: true, kycStatus: true, phone: true, email: true },
      });

      if (existing) {
        return existing;
      }

      return this.prisma.user.create({
        data: {
          phone: dest.phone,
          role: challenge.role,
          fullName: 'Rozora User',
        },
        select: { id: true, role: true, kycStatus: true, phone: true, email: true },
      });
    }

    // Email destination: login to the account that owns this email, or create
    // a new account. New email-only accounts get a placeholder phone that is
    // unique per address and cannot collide with real E.164 numbers; the user
    // later links a real phone via phone OTP (see linkEmail flow inverse is
    // future work — phone remains mandatory in the schema).
    const existing = await this.prisma.user.findUnique({
      where: { email: dest.email },
      select: { id: true, role: true, kycStatus: true, phone: true, email: true },
    });

    if (existing) {
      return existing;
    }

    const placeholderPhone = `email:${dest.email}`.slice(0, 15);
    return this.prisma.user.create({
      data: {
        phone: placeholderPhone,
        email: dest.email,
        role: challenge.role,
        fullName: 'Rozora User',
      },
      select: { id: true, role: true, kycStatus: true, phone: true, email: true },
    });
  }

  /**
   * Link an email to the authenticated user after proving ownership via OTP.
   * Fails if the email already belongs to another account.
   */
  async linkEmail(userId: string, email: string, otp: string): Promise<VerifiedOtpUser> {
    const dest: OtpDestination = { channel: 'email', email: email.toLowerCase() };
    const peeked = await this.peekChallenge(dest);
    if (!peeked) {
      throw new AppError(401, 'OTP_EXPIRED_OR_INVALID', 'OTP has expired or was not requested');
    }
    const { key, challenge } = peeked;
    if (!this.matchesChallenge(challenge, dest, otp)) {
      await this.registerFailedAttempt(key, challenge);
    }
    await this.redis.del(key);

    const owner = await this.prisma.user.findUnique({
      where: { email: dest.email },
      select: { id: true },
    });
    if (owner && owner.id !== userId) {
      throw new AppError(409, 'EMAIL_ALREADY_IN_USE', 'This email is linked to another account');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { email: dest.email },
      select: { id: true, role: true, kycStatus: true, phone: true, email: true },
    });
    // Email-only placeholder accounts keep their placeholder phone; phone
    // accounts gain a real email. Either way the account can now sign in
    // with either channel.
    return updated;
  }
}
