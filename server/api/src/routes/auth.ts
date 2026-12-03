import {
  logoutSchema,
  otpSendSchema,
  otpVerifySchema,
  refreshTokenSchema,
} from '@rozora/validators';
import type { FastifyInstance } from 'fastify';
import { sendSuccess } from '../lib/response.js';
import { type OtpService } from '../services/otp-service.js';
import { type SessionService } from '../services/session-service.js';

export function registerAuthRoutes(
  app: FastifyInstance,
  otpService: OtpService,
  sessionService: SessionService,
): void {
  app.post('/api/v1/auth/otp/send', async (req, reply) => {
    const body = otpSendSchema.parse(req.body);
    const result = await otpService.sendOtp(body.phone, body.role, req.ip);
    return sendSuccess(req, reply, result, 200);
  });

  app.post('/api/v1/auth/otp/verify', async (req, reply) => {
    const body = otpVerifySchema.parse(req.body);
    const user = await otpService.verifyOtp(body.phone, body.otp);
    const session = await sessionService.issueSession(user);
    return sendSuccess(req, reply, session, 200);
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
