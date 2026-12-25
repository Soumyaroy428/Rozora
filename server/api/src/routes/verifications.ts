import { type ManualVerificationStatus } from '@rozora/db';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { sendSuccess } from '../lib/response.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { type NotificationService } from '../services/notification-service.js';
import { type SessionService } from '../services/session-service.js';
import { type VerificationService } from '../services/verification-service.js';

const submitManualSchema = z.object({
  method: z.enum(['MANUAL', 'AADHAAR_OTP', 'DIGILOCKER']).optional(),
  documentType: z.enum(['VOTER_ID', 'DRIVING_LICENCE', 'PASSPORT', 'AADHAAR_OPTIONAL', 'OTHER']),
  secureDocumentReferences: z.array(z.string().min(5).max(300)).min(1).max(4),
  consentVersion: z.string().trim().min(2).max(32),
  consentGiven: z.boolean(),
});

const listQuerySchema = z.object({
  status: z
    .enum([
      'NOT_STARTED',
      'PENDING',
      'UNDER_REVIEW',
      'VERIFIED',
      'REJECTED',
      'RESUBMISSION_REQUIRED',
    ])
    .optional(),
  search: z.string().trim().max(64).optional(),
});

const idParamsSchema = z.object({
  id: z.string().uuid(),
});

const decisionBodySchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT', 'REQUEST_RESUBMISSION']),
  rejectionReason: z.string().trim().max(500).optional(),
  internalNote: z.string().trim().max(1000).optional(),
});

const documentUrlBodySchema = z.object({
  objectKey: z.string().trim().min(10).max(300),
});

export function registerVerificationRoutes(
  app: FastifyInstance,
  verificationService: VerificationService,
  sessionService: SessionService,
  notificationService?: NotificationService,
): void {
  const requireAuth = authenticate(sessionService);

  if (notificationService) {
    app.get('/api/v1/notifications', { preHandler: [requireAuth] }, async (req, reply) => {
      const notifications = await notificationService.listForUser(req.user!.sub);
      return sendSuccess(req, reply, { notifications }, 200);
    });
  }

  app.get(
    '/api/v1/verifications/me',
    { preHandler: [requireAuth, requireRole('WORKER')] },
    async (req, reply) => {
      const result = await verificationService.getLatestForWorker(req.user!.sub);
      return sendSuccess(req, reply, result, 200);
    },
  );

  app.post(
    '/api/v1/verifications/manual',
    { preHandler: [requireAuth, requireRole('WORKER')] },
    async (req, reply) => {
      const body = submitManualSchema.parse(req.body);
      const verification = await verificationService.submitManualVerification(req.user!.sub, body);
      return sendSuccess(req, reply, { verification }, 201);
    },
  );

  app.get(
    '/api/v1/admin/verifications',
    { preHandler: [requireAuth, requireRole('ADMIN')] },
    async (req, reply) => {
      const query = listQuerySchema.parse(req.query);
      const verifications = await verificationService.listForAdmin({
        status: query.status as ManualVerificationStatus | undefined,
        search: query.search,
      });
      return sendSuccess(req, reply, { verifications }, 200);
    },
  );

  app.post(
    '/api/v1/admin/verifications/:id/decision',
    { preHandler: [requireAuth, requireRole('ADMIN')] },
    async (req, reply) => {
      const { id } = idParamsSchema.parse(req.params);
      const body = decisionBodySchema.parse(req.body);
      const verification = await verificationService.adminDecide(req.user!.sub, id, body);
      return sendSuccess(req, reply, { verification }, 200);
    },
  );

  app.post(
    '/api/v1/admin/verifications/:id/document-url',
    { preHandler: [requireAuth, requireRole('ADMIN')] },
    async (req, reply) => {
      const { id } = idParamsSchema.parse(req.params);
      const body = documentUrlBodySchema.parse(req.body);
      const signed = await verificationService.getDocumentReadUrlForAdmin(
        req.user!.sub,
        id,
        body.objectKey,
      );
      return sendSuccess(req, reply, signed, 200);
    },
  );
}
