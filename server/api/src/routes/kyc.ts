import { aadhaarOkycVerifySchema, panVerifySchema, upiPennyDropSchema } from '@rozora/validators';
import type { FastifyInstance } from 'fastify';
import { sendSuccess } from '../lib/response.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { type KycService } from '../services/kyc-service.js';
import { type SessionService } from '../services/session-service.js';

export function registerKycRoutes(
  app: FastifyInstance,
  kycService: KycService,
  sessionService: SessionService,
): void {
  const requireAuth = authenticate(sessionService);

  app.post(
    '/api/v1/kyc/aadhaar/verify',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const body = aadhaarOkycVerifySchema.parse(req.body);
      const result = await kycService.verifyAadhaar(req.user!.sub, body);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.post(
    '/api/v1/kyc/pan/verify',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const body = panVerifySchema.parse(req.body);
      const result = await kycService.verifyPan(req.user!.sub, body.pan);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.post(
    '/api/v1/kyc/upi/penny-drop',
    { preHandler: [requireAuth, requireRole('WORKER')] },
    async (req, reply) => {
      const body = upiPennyDropSchema.parse(req.body);
      const result = await kycService.verifyUpiPennyDrop(req.user!.sub, body.upiVpa);
      return sendSuccess(req, reply, result, 200);
    },
  );
}
