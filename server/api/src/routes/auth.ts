import {
  logoutSchema,
  otpSendSchema,
  otpVerifySchema,
  refreshTokenSchema,
} from '@rozora/validators';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { sendSuccess } from '../lib/response.js';
import { authenticate } from '../middleware/auth.js';
import { type OtpService } from '../services/otp-service.js';
import { type SessionService } from '../services/session-service.js';

const linkEmailSendSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
});

const linkEmailVerifySchema = linkEmailSendSchema.extend({
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit numeric code'),
});

export function registerAuthRoutes(
  app: FastifyInstance,
  otpService: OtpService,
  sessionService: SessionService,
): void {
  app.post('/api/v1/auth/otp/send', async (req, reply) => {
    const body = otpSendSchema.parse(req.body);
    const destination = body.email
      ? { channel: 'email' as const, email: body.email }
      : { channel: 'phone' as const, phone: body.phone! };
    const result = await otpService.sendOtp(destination, body.role, req.ip);
    return sendSuccess(req, reply, result, 200);
  });

  app.post('/api/v1/auth/otp/verify', async (req, reply) => {
    const body = otpVerifySchema.parse(req.body);
    const destination = body.email
      ? { channel: 'email' as const, email: body.email }
      : { channel: 'phone' as const, phone: body.phone! };
    const user = await otpService.verifyOtp(destination, body.otp);
    const session = await sessionService.issueSession(user);
    return sendSuccess(req, reply, session, 200);
  });

  const requireAuth = authenticate(sessionService);

  app.post('/api/v1/auth/email/link/send', { preHandler: [requireAuth] }, async (req, reply) => {
    const body = linkEmailSendSchema.parse(req.body);
    const result = await otpService.sendOtp(
      { channel: 'email', email: body.email },
      'WORKER',
      req.ip,
      { userId: req.user!.sub, purpose: 'link' },
    );
    return sendSuccess(req, reply, result, 200);
  });

  app.post('/api/v1/auth/email/link/verify', { preHandler: [requireAuth] }, async (req, reply) => {
    const body = linkEmailVerifySchema.parse(req.body);
    const user = await otpService.linkEmail(req.user!.sub, body.email, body.otp);
    return sendSuccess(req, reply, { user }, 200);
  });

  app.post('/api/v1/auth/refresh', async (req, reply) => {
    const body = refreshTokenSchema.parse(req.body);
    const session = await sessionService.refreshSession(body.refreshToken);
    return sendSuccess(req, reply, session, 200);
  });

  app.post('/api/v1/auth/logout', async (req, reply) => {
    const body = logoutSchema.parse(req.body);
    await sessionService.revokeSession(body.refreshToken);
    return sendSuccess(req, reply, { loggedOut: true }, 200);
  });
}
