import { type PrismaClient } from '@rozora/db';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { sendSuccess } from '../lib/response.js';
import { assertStoreOwnership, authenticate, requireRole } from '../middleware/auth.js';
import { type SessionService } from '../services/session-service.js';

const storeIdParamsSchema = z.object({
  storeId: z.string().uuid(),
});

const updateMeSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
});

export function registerProtectedRoutes(
  app: FastifyInstance,
  prisma: PrismaClient,
  sessionService: SessionService,
): void {
  const requireAuth = authenticate(sessionService);

  app.get('/api/v1/me', { preHandler: [requireAuth] }, async (req, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.sub },
      select: {
        id: true,
        role: true,
        phone: true,
        email: true,
        fullName: true,
        kycStatus: true,
      },
    });
    return sendSuccess(req, reply, { user }, 200);
  });

  app.patch('/api/v1/me', { preHandler: [requireAuth] }, async (req, reply) => {
    const body = updateMeSchema.parse(req.body);
    const user = await prisma.user.update({
      where: { id: req.user!.sub },
      data: { fullName: body.fullName },
      select: {
        id: true,
        role: true,
        phone: true,
        email: true,
        fullName: true,
        kycStatus: true,
      },
    });
    return sendSuccess(req, reply, { user }, 200);
  });

  app.get(
    '/api/v1/employer/stores/:storeId',
    { preHandler: [requireAuth, requireRole('EMPLOYER')] },
    async (req, reply) => {
      const { storeId } = storeIdParamsSchema.parse(req.params);
      const store = await assertStoreOwnership(prisma, storeId, req.user!.sub);
      return sendSuccess(req, reply, { store }, 200);
    },
  );

  app.get(
    '/api/v1/admin/ping',
    { preHandler: [requireAuth, requireRole('ADMIN')] },
    async (req, reply) => {
      return sendSuccess(req, reply, { pong: true, adminId: req.user!.sub }, 200);
    },
  );
}
