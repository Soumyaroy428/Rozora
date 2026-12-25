import { randomUUID } from 'node:crypto';
import compress from '@fastify/compress';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { createPrismaClient, type PrismaClient } from '@rozora/db';
import Fastify, { type FastifyInstance } from 'fastify';
import { Redis } from 'ioredis';
import { ZodError } from 'zod';
import { type ApiEnv } from './config/env.js';
import { AppError } from './lib/errors.js';
import { createGlobalRateLimitHook } from './lib/rate-limit.js';
import { sendError } from './lib/response.js';
import { BookingService } from './services/booking-service.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerAttendanceRoutes } from './routes/attendance.js';
import { registerBookingRoutes } from './routes/bookings.js';
import { registerHealthRoutes, type HealthDeps } from './routes/health.js';
import { registerKycRoutes } from './routes/kyc.js';
import { registerProtectedRoutes } from './routes/me.js';
import { registerShiftRoutes } from './routes/shifts.js';
import { registerStoreRoutes } from './routes/stores.js';
import { registerVerificationRoutes } from './routes/verifications.js';
import { registerWalletRoutes } from './routes/wallet.js';
import { registerWebhookRoutes } from './routes/webhooks.js';
import { EscrowService } from './services/escrow-service.js';
import { GeofenceService } from './services/geofence-service.js';
import { DiscoveryService } from './services/discovery-service.js';
import { PayinService } from './services/payin-service.js';
import { PayoutService } from './services/payout-service.js';
import { QrService } from './services/qr-service.js';
import { type KycProviderAdapter, SandboxKycProvider } from './services/kyc-provider.js';
import {
  createDigiLockerProvider,
  type DigiLockerProviderAdapter,
} from './services/digilocker-provider.js';
import { KycService } from './services/kyc-service.js';
import {
  createEmailOtpProvider,
  DevSandboxOtpProvider,
  Msg91OtpProvider,
  type EmailOtpProvider,
  type OtpProvider,
} from './services/otp-provider.js';
import { OtpService } from './services/otp-service.js';
import { SessionService } from './services/session-service.js';
import { ShiftService } from './services/shift-service.js';
import { StoreService } from './services/store-service.js';
import { NotificationService } from './services/notification-service.js';
import { StorageService } from './services/storage-service.js';
import { VerificationService } from './services/verification-service.js';
import { AttendanceService } from './services/attendance-service.js';

export interface BuildAppOptions {
  env: ApiEnv;
  prisma?: PrismaClient;
  redis?: Redis;
  healthDeps?: HealthDeps;
  otpProvider?: OtpProvider;
  emailOtpProvider?: EmailOtpProvider;
  kycProvider?: KycProviderAdapter;
  digilockerProvider?: DigiLockerProviderAdapter;
  sessionService?: SessionService;
  logger?: boolean;
}

export async function buildApp(options: BuildAppOptions): Promise<{
  app: FastifyInstance;
  prisma: PrismaClient;
  redis: Redis;
  sessionService: SessionService;
}> {
  const { env } = options;
  const ownsPrisma = !options.prisma;
  const ownsRedis = !options.redis;

  const prisma = options.prisma ?? createPrismaClient(env.DATABASE_URL);
  const redis = options.redis ?? new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2 });

  const app = Fastify({
    trustProxy: env.NODE_ENV === 'production',
    connectionTimeout: 15_000,
    requestTimeout: 30_000,
    logger:
      options.logger === false
        ? false
        : {
            level: env.NODE_ENV === 'production' ? 'info' : 'debug',
            redact: [
              'req.headers.authorization',
              'req.headers.cookie',
              'res.headers["set-cookie"]',
              '*.password',
              '*.otp',
              '*.pan',
              '*.aadhaar',
            ],
          },
    genReqId: (req) => {
      const incoming = req.headers['x-request-id'];
      if (typeof incoming === 'string' && incoming.trim().length > 0) {
        return incoming.trim();
      }
      return `req_${randomUUID().replace(/-/g, '')}`;
    },
  });

  app.addHook('onSend', async (req, reply) => {
    reply.header('x-request-id', String(req.id));
  });

  app.addHook('onResponse', async (req, reply) => {
    const durationMs = Math.round(reply.elapsedTime);
    if (durationMs >= 1000) {
      req.log.warn(
        {
          requestId: req.id,
          method: req.method,
          url: req.routeOptions.url ?? req.url,
          statusCode: reply.statusCode,
          durationMs,
        },
        'Slow API request',
      );
    }
  });

  await app.register(helmet);
  app.addHook(
    'onRequest',
    createGlobalRateLimitHook(redis, {
      maxRequests: env.NODE_ENV === 'test' ? 1000 : 120,
      windowSeconds: 60,
    }),
  );
  await app.register(compress, {
    global: true,
    encodings: ['br', 'gzip', 'deflate'],
    threshold: 1024,
  });

  const allowedOrigins = env.SOCKET_CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) {
        cb(null, true);
        return;
      }
      const isAllowed =
        allowedOrigins.includes(origin) ||
        /^https:\/\/(?:rozora|employer-web|admin-web|worker-web)(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(
          origin,
        ) ||
        (env.NODE_ENV !== 'production' && /^http:\/\/localhost:\d+$/i.test(origin));
      cb(null, isAllowed);
    },
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  app.setNotFoundHandler((req, reply) => {
    return sendError(req, reply, 404, 'NOT_FOUND', `Route ${req.method} ${req.url} not found`);
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      const summary = err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
      return sendError(req, reply, 400, 'VALIDATION_ERROR', summary);
    }

    if (err instanceof AppError) {
      if (err.statusCode >= 500) {
        req.log.error({ err, requestId: req.id }, 'Upstream API error');
      }
      return sendError(req, reply, err.statusCode, err.code, err.message);
    }

    req.log.error({ err, requestId: req.id }, 'Unhandled API error');
    const message =
      env.NODE_ENV === 'production'
        ? 'Internal server error'
        : err instanceof Error
          ? err.message
          : 'Internal server error';
    return sendError(req, reply, 500, 'INTERNAL_SERVER_ERROR', message);
  });

  const healthDeps: HealthDeps = options.healthDeps ?? {
    checkPostgres: async () => {
      await prisma.$queryRaw`SELECT 1`;
    },
    checkRedis: async () => {
      await redis.ping();
    },
  };

  registerHealthRoutes(app, healthDeps);

  const otpProvider: OtpProvider =
    options.otpProvider ??
    (env.NODE_ENV === 'production' && env.MSG91_AUTH_KEY && env.MSG91_OTP_TEMPLATE_ID
      ? new Msg91OtpProvider(env.MSG91_AUTH_KEY, env.MSG91_OTP_TEMPLATE_ID)
      : new DevSandboxOtpProvider());

  const sessionService =
    options.sessionService ??
    (await SessionService.create(
      prisma,
      redis,
      env.JWT_PRIVATE_KEY,
      env.JWT_PUBLIC_KEY,
      env.NODE_ENV,
    ));

  const otpService = new OtpService(
    prisma,
    redis,
    otpProvider,
    env.OTP_PEPPER,
    options.emailOtpProvider ?? createEmailOtpProvider(env),
  );
  const kycService = new KycService(
    prisma,
    options.kycProvider ?? new SandboxKycProvider(),
    env.KYC_HASH_PEPPER,
    options.digilockerProvider ?? createDigiLockerProvider(env),
    redis,
    env.DIGILOCKER_REDIRECT_URI,
  );
  const escrowService = new EscrowService(prisma);
  const payinService = new PayinService(prisma);
  const payoutService = new PayoutService(prisma, redis);
  const storeService = new StoreService(prisma);
  const qrService = new QrService(prisma, redis);
  const shiftService = new ShiftService(prisma, redis);
  const discoveryService = new DiscoveryService(prisma, redis);
  const bookingService = new BookingService(prisma, redis);
  const storageService = new StorageService({ signingSecret: env.STORAGE_SIGNING_SECRET });
  const notificationService = new NotificationService(redis);
  const verificationService = new VerificationService(prisma, storageService, notificationService);
  const geofenceService = new GeofenceService(prisma);
  const attendanceService = new AttendanceService(prisma, qrService, geofenceService);
  registerAuthRoutes(app, otpService, sessionService);
  registerAttendanceRoutes(app, storageService, attendanceService, sessionService);
  registerProtectedRoutes(app, prisma, sessionService);
  registerKycRoutes(app, kycService, sessionService);
  registerVerificationRoutes(app, verificationService, sessionService, notificationService);
  registerWalletRoutes(app, escrowService, payinService, sessionService);
  registerStoreRoutes(app, storeService, qrService, sessionService);
  registerShiftRoutes(app, shiftService, discoveryService, sessionService);
  registerBookingRoutes(app, bookingService, sessionService);
  registerWebhookRoutes(app, payinService, payoutService, {
    cashfreeWebhookSecret: env.CASHFREE_WEBHOOK_SECRET ?? 'whsec_test_cashfree_secret',
    razorpayWebhookSecret: env.RAZORPAY_WEBHOOK_SECRET ?? 'whsec_test_razorpay_secret',
  });

  app.addHook('onClose', async () => {
    await payoutService.close();
    if (ownsPrisma) {
      await prisma.$disconnect();
    }
    if (ownsRedis) {
      redis.disconnect();
    }
  });

  return { app, prisma, redis, sessionService };
}
