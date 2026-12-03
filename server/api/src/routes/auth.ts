import { otpSendSchema, otpVerifySchema } from '@rozora/validators';
import type { FastifyInstance } from 'fastify';
import { sendSuccess } from '../lib/response.js';
import { type OtpService } from '../services/otp-service.js';

export function registerAuthRoutes(app: FastifyInstance, otpService: OtpService): void {
  app.post('/api/v1/auth/otp/send', async (req, reply) => {
    const body = otpSendSchema.parse(req.body);
    const result = await otpService.sendOtp(body.phone, body.role, req.ip);
    return sendSuccess(req, reply, result, 200);
  });

  app.post('/api/v1/auth/otp/verify', async (req, reply) => {
    const body = otpVerifySchema.parse(req.body);
    const user = await otpService.verifyOtp(body.phone, body.otp);
    return sendSuccess(req, reply, { user }, 200);
  });
}
