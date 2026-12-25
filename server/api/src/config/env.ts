import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  REDIS_URL: z.string().min(1, 'REDIS_URL is required'),
  SOCKET_CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001'),
  JWT_PRIVATE_KEY: z.string().optional(),
  JWT_PUBLIC_KEY: z.string().optional(),
  CASHFREE_WEBHOOK_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_OTP_TEMPLATE_ID: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  SENDGRID_API_KEY: z.string().optional(),
  EMAIL_WEBHOOK_URL: z.string().optional(),
  EMAIL_WEBHOOK_SECRET: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  DIGILOCKER_CLIENT_ID: z.string().optional(),
  DIGILOCKER_CLIENT_SECRET: z.string().optional(),
  DIGILOCKER_REDIRECT_URI: z.string().optional(),
  DIGILOCKER_AUTHORIZE_URL: z.string().optional(),
  DIGILOCKER_TOKEN_URL: z.string().optional(),
  DIGILOCKER_API_BASE_URL: z.string().optional(),
  KYC_HASH_PEPPER: z.string().min(16).optional(),
  STORAGE_SIGNING_SECRET: z.string().min(16).optional(),
  OTP_PEPPER: z.string().min(16).optional(),
});

export type ApiEnv = z.infer<typeof envSchema>;

export function loadEnv(overrides?: Partial<Record<string, string>>): ApiEnv {
  const rootEnvPath = resolve(process.cwd(), '../../.env');
  if (process.env.NODE_ENV !== 'production' && existsSync(rootEnvPath)) {
    process.loadEnvFile(rootEnvPath);
  }

  const raw = { ...process.env, ...overrides };
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const missingKeys = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration for: ${missingKeys}`);
  }
  if (parsed.data.NODE_ENV === 'production') {
    const missingSecrets: string[] = [];
    if (!parsed.data.KYC_HASH_PEPPER) missingSecrets.push('KYC_HASH_PEPPER');
    if (!parsed.data.STORAGE_SIGNING_SECRET) missingSecrets.push('STORAGE_SIGNING_SECRET');
    if (!parsed.data.OTP_PEPPER) missingSecrets.push('OTP_PEPPER');
    if (!parsed.data.CASHFREE_WEBHOOK_SECRET) missingSecrets.push('CASHFREE_WEBHOOK_SECRET');
    if (!parsed.data.RAZORPAY_WEBHOOK_SECRET) missingSecrets.push('RAZORPAY_WEBHOOK_SECRET');
    if (missingSecrets.length > 0) {
      console.warn(
        `[security] Missing recommended production secrets: ${missingSecrets.join(', ')}. Using dev fallback until configured.`,
      );
    }
  }
  return parsed.data;
}
