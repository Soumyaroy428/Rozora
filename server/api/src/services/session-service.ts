import { createHash, generateKeyPairSync, randomBytes, randomUUID } from 'node:crypto';
import { type KycStatus, type PrismaClient, type UserRole } from '@rozora/db';
import { type Redis } from 'ioredis';
import { importPKCS8, importSPKI, jwtVerify, SignJWT } from 'jose';

type RsaKey = Awaited<ReturnType<typeof importPKCS8>>;
import { AppError } from '../lib/errors.js';

const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days (AUTH.md)

export interface AccessTokenClaims {
  sub: string;
  role: UserRole;
  kycStatus: KycStatus;
  jti: string;
}

export interface SessionUser {
  id: string;
  role: UserRole;
  kycStatus: KycStatus;
  phone: string;
  email?: string | null;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
}

interface StoredRefreshFamily {
  userId: string;
  activeHash: string;
  usedHashes: string[];
}

export class SessionService {
  private constructor(
    private readonly prisma: PrismaClient,
    private readonly redis: Redis,
    private readonly privateKey: RsaKey,
    private readonly publicKey: RsaKey,
  ) {}

  static async create(
    prisma: PrismaClient,
    redis: Redis,
    privatePem?: string,
    publicPem?: string,
    nodeEnv = 'development',
  ): Promise<SessionService> {
    const hasConfiguredKeys =
      privatePem &&
      publicPem &&
      privatePem.includes('BEGIN') &&
      publicPem.includes('BEGIN') &&
      !privatePem.includes('REPLACE_WITH');

    if (hasConfiguredKeys) {
      const priv = await importPKCS8(privatePem.replace(/\\n/g, '\n'), 'RS256');
      const pub = await importSPKI(publicPem.replace(/\\n/g, '\n'), 'RS256');
      return new SessionService(prisma, redis, priv, pub);
    }

    if (nodeEnv === 'production') {
      throw new Error('JWT_PRIVATE_KEY and JWT_PUBLIC_KEY are required in production');
    }

    // Ephemeral RSA-2048 keypair for local dev/test when PEM keys are not configured
    const { privateKey, publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });
    const priv = await importPKCS8(privateKey, 'RS256');
    const pub = await importSPKI(publicKey, 'RS256');
    return new SessionService(prisma, redis, priv, pub);
  }

  private hashSecret(secret: string): string {
    return createHash('sha256').update(secret).digest('hex');
  }

  private parseRefreshToken(token: string): { familyId: string; secret: string } {
    const parts = token.split('_');
    if (parts.length !== 3 || parts[0] !== 'rt' || !parts[1] || !parts[2]) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token');
    }
    return { familyId: parts[1], secret: parts[2] };
  }

  async signAccessToken(user: Pick<SessionUser, 'id' | 'role' | 'kycStatus'>): Promise<string> {
    return new SignJWT({
      role: user.role,
      kycStatus: user.kycStatus,
    })
      .setProtectedHeader({ alg: 'RS256' })
      .setSubject(user.id)
      .setJti(randomUUID())
      .setIssuedAt()
      .setExpirationTime(ACCESS_TOKEN_TTL)
      .sign(this.privateKey);
  }

  async verifyAccessToken(token: string): Promise<AccessTokenClaims> {
    try {
      const { payload } = await jwtVerify(token, this.publicKey, {
        algorithms: ['RS256'],
      });
      if (!payload.sub || !payload.role || !payload.kycStatus || !payload.jti) {
        throw new AppError(401, 'INVALID_ACCESS_TOKEN', 'Malformed access token claims');
      }
      return {
        sub: payload.sub,
        role: payload.role as UserRole,
        kycStatus: payload.kycStatus as KycStatus,
        jti: payload.jti,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(401, 'INVALID_ACCESS_TOKEN', 'Invalid or expired access token');
    }
  }

  async issueSession(user: SessionUser): Promise<SessionTokens> {
    const familyId = randomUUID().replace(/-/g, '');
    const secret = randomBytes(32).toString('hex');
    const family: StoredRefreshFamily = {
      userId: user.id,
      activeHash: this.hashSecret(secret),
      usedHashes: [],
    };

    await this.redis.set(
      `rt:family:${familyId}`,
      JSON.stringify(family),
      'EX',
      REFRESH_TTL_SECONDS,
    );

    const accessToken = await this.signAccessToken(user);
    return {
      accessToken,
      refreshToken: `rt_${familyId}_${secret}`,
      user,
    };
  }

  async refreshSession(refreshToken: string): Promise<SessionTokens> {
    const { familyId, secret } = this.parseRefreshToken(refreshToken);
    const key = `rt:family:${familyId}`;
    const raw = await this.redis.get(key);
    if (!raw) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh session expired or revoked');
    }

    const family = JSON.parse(raw) as StoredRefreshFamily;
    const incomingHash = this.hashSecret(secret);

    // Replay detection: if a previously rotated token is reused, revoke the entire family
    if (family.usedHashes.includes(incomingHash)) {
      await this.redis.del(key);
      throw new AppError(
        401,
        'REFRESH_TOKEN_REUSE_DETECTED',
        'Refresh token reuse detected; session family revoked',
      );
    }

    if (incomingHash !== family.activeHash) {
      throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: family.userId },
      select: {
        id: true,
        role: true,
        kycStatus: true,
        phone: true,
        email: true,
        suspendedUntil: true,
      },
    });

    if (!user || (user.suspendedUntil && user.suspendedUntil > new Date())) {
      await this.redis.del(key);
      throw new AppError(403, 'ACCOUNT_SUSPENDED', 'User account is unavailable or suspended');
    }

    const nextSecret = randomBytes(32).toString('hex');
    const updated: StoredRefreshFamily = {
      userId: family.userId,
      activeHash: this.hashSecret(nextSecret),
      usedHashes: [...family.usedHashes, family.activeHash],
    };

    await this.redis.set(key, JSON.stringify(updated), 'EX', REFRESH_TTL_SECONDS);

    const sessionUser: SessionUser = {
      id: user.id,
      role: user.role,
      kycStatus: user.kycStatus,
      phone: user.phone,
      email: user.email,
    };

    const accessToken = await this.signAccessToken(sessionUser);
    return {
      accessToken,
      refreshToken: `rt_${familyId}_${nextSecret}`,
      user: sessionUser,
    };
  }

  async revokeSession(refreshToken: string): Promise<void> {
    const { familyId } = this.parseRefreshToken(refreshToken);
    await this.redis.del(`rt:family:${familyId}`);
  }
}
