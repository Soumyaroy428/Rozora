import {
  aadhaarOkycVerifySchema,
  digilockerExchangeSchema,
  digilockerStartSchema,
  educationDetailsSchema,
  panVerifySchema,
  personalDetailsSchema,
  upiPennyDropSchema,
} from '@rozora/validators';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { sendSuccess } from '../lib/response.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { type KycService } from '../services/kyc-service.js';
import { type SessionService } from '../services/session-service.js';

const callbackQuerySchema = z.object({
  code: z.string().max(512).optional(),
  state: z.string().max(256).optional(),
  error: z.string().max(128).optional(),
  error_description: z.string().max(256).optional(),
});

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export function registerKycRoutes(
  app: FastifyInstance,
  kycService: KycService,
  sessionService: SessionService,
): void {
  const requireAuth = authenticate(sessionService);

  app.get(
    '/api/v1/kyc/digilocker/status',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      return sendSuccess(req, reply, kycService.getDigiLockerStatus(), 200);
    },
  );

  app.post(
    '/api/v1/kyc/digilocker/start',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      digilockerStartSchema.parse(req.body);
      const host = req.headers.host || 'localhost:4000';
      const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol || 'http';
      const defaultCallbackUrl = `${proto}://${host}/api/v1/kyc/digilocker/callback`;
      const result = await kycService.startDigiLocker(req.user!.sub, defaultCallbackUrl);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.get('/api/v1/kyc/digilocker/callback', async (req, reply) => {
    const query = callbackQuerySchema.parse(req.query);
    const params = new URLSearchParams();
    if (query.code) params.set('code', query.code);
    if (query.state) params.set('state', query.state);
    if (query.error) params.set('digilockerError', query.error_description || query.error);
    const appDeepLink = `rozora-worker://kyc?${params.toString()}`;
    const safeLink = escapeHtml(appDeepLink);
    reply.header('Content-Type', 'text/html; charset=utf-8');
    return reply
      .code(200)
      .send(
        `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${safeLink}"><title>Returning to Rozora</title></head><body style="font-family:system-ui,sans-serif;padding:24px;text-align:center"><h2>Returning to Rozora Worker…</h2><p><a href="${safeLink}">Tap here if the app does not open automatically</a></p><script>window.location.replace(${JSON.stringify(appDeepLink).replaceAll('<', '\\u003c')});</script></body></html>`,
      );
  });

  app.post(
    '/api/v1/kyc/digilocker/exchange',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const body = digilockerExchangeSchema.parse(req.body);
      const result = await kycService.exchangeDigiLockerCode(req.user!.sub, body);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.post(
    '/api/v1/kyc/personal-details',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const body = personalDetailsSchema.parse(req.body);
      const user = await kycService.savePersonalDetails(req.user!.sub, body);
      return sendSuccess(req, reply, { user }, 200);
    },
  );

  app.post(
    '/api/v1/kyc/education-details',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const body = educationDetailsSchema.parse(req.body);
      const user = await kycService.saveEducationDetails(req.user!.sub, body);
      return sendSuccess(req, reply, { user }, 200);
    },
  );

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
