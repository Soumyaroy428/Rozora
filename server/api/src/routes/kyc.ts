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

const cancelSessionParamsSchema = z.object({
  state: z.string().trim().min(8).max(256),
});

const documentUploadUrlSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
});

const documentIdParamsSchema = z.object({
  documentId: z.string().uuid(),
});

const documentMismatchSchema = z.object({
  note: z.string().trim().min(5, 'Please briefly describe the mismatch').max(500),
});

const verificationNoteSchema = z
  .object({
    note: z.string().trim().max(500).optional(),
  })
  .optional();

const CALLBACK_ERROR_MESSAGES: Record<string, { code: string; message: string }> = {
  access_denied: {
    code: 'consent_denied',
    message: 'You declined DigiLocker consent. You can retry or enter details manually.',
  },
  cancelled: {
    code: 'cancelled',
    message: 'DigiLocker sign-in was cancelled. You can retry or enter details manually.',
  },
  invalid_grant: {
    code: 'session_expired',
    message: 'Your DigiLocker session expired. Please start a new connection.',
  },
  expired: {
    code: 'session_expired',
    message: 'Your DigiLocker session expired. Please start a new connection.',
  },
  server_error: {
    code: 'provider_unavailable',
    message: 'DigiLocker is temporarily unavailable. Please retry or enter details manually.',
  },
  temporarily_unavailable: {
    code: 'provider_unavailable',
    message: 'DigiLocker is temporarily unavailable. Please retry or enter details manually.',
  },
};

function sanitizeCallbackError(error?: string): { code: string; message: string } {
  const normalized = error?.trim().toLowerCase() ?? '';
  return (
    CALLBACK_ERROR_MESSAGES[normalized] ?? {
      code: 'invalid_callback',
      message: 'Invalid or incomplete DigiLocker response. Please retry or enter details manually.',
    }
  );
}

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
      const body = digilockerStartSchema.parse(req.body);
      const host = req.headers.host || 'localhost:4000';
      const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol || 'http';
      const defaultCallbackUrl = `${proto}://${host}/api/v1/kyc/digilocker/callback`;
      const result = await kycService.startDigiLocker(
        req.user!.sub,
        defaultCallbackUrl,
        body.requestedCategories,
      );
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.post(
    '/api/v1/kyc/digilocker/sessions/:state/cancel',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const { state } = cancelSessionParamsSchema.parse(req.params);
      const result = await kycService.cancelDigiLockerSession(req.user!.sub, state);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.get('/api/v1/kyc/digilocker/callback', async (req, reply) => {
    const query = callbackQuerySchema.parse(req.query);
    const params = new URLSearchParams();
    if (query.error) {
      const mapped = sanitizeCallbackError(query.error);
      params.set('digilockerErrorCode', mapped.code);
      params.set('digilockerError', mapped.message);
    } else if (query.code && query.state) {
      params.set('code', query.code);
      params.set('state', query.state);
    } else {
      const mapped = sanitizeCallbackError();
      params.set('digilockerErrorCode', mapped.code);
      params.set('digilockerError', mapped.message);
    }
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

  app.get(
    '/api/v1/kyc/documents',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const documents = await kycService.listWorkerDocuments(req.user!.sub);
      return sendSuccess(req, reply, { documents }, 200);
    },
  );

  app.post(
    '/api/v1/kyc/documents/upload-url',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const body = documentUploadUrlSchema.parse(req.body);
      const result = kycService.createDocumentUploadUrl(req.user!.sub, body.contentType);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.post(
    '/api/v1/kyc/documents/:documentId/mismatch',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const { documentId } = documentIdParamsSchema.parse(req.params);
      const body = documentMismatchSchema.parse(req.body);
      const result = await kycService.flagDocumentMismatch(req.user!.sub, documentId, body.note);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.delete(
    '/api/v1/kyc/documents/:documentId',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const { documentId } = documentIdParamsSchema.parse(req.params);
      const result = await kycService.removeOptionalDocument(req.user!.sub, documentId);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.get(
    '/api/v1/kyc/verification/status',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const result = await kycService.getVerificationStatus(req.user!.sub);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.post(
    '/api/v1/kyc/verification/submit',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const body = verificationNoteSchema.parse(req.body);
      const result = await kycService.submitVerification(req.user!.sub, body?.note);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.post(
    '/api/v1/kyc/verification/retry',
    { preHandler: [requireAuth, requireRole('WORKER', 'EMPLOYER')] },
    async (req, reply) => {
      const body = verificationNoteSchema.parse(req.body);
      const result = await kycService.retryVerification(req.user!.sub, body?.note);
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
