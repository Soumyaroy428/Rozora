import { createStoreSchema, updateStoreSchema } from '@rozora/validators';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { sendSuccess } from '../lib/response.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { type QrService } from '../services/qr-service.js';
import { type SessionService } from '../services/session-service.js';
import { type StoreService } from '../services/store-service.js';

const storeIdParamsSchema = z.object({
  storeId: z.string().uuid(),
});

export function registerStoreRoutes(
  app: FastifyInstance,
  storeService: StoreService,
  qrService: QrService,
  sessionService: SessionService,
): void {
  const requireAuth = authenticate(sessionService);
  const employerOnly = [requireAuth, requireRole('EMPLOYER')];

  app.post('/api/v1/employer/stores', { preHandler: employerOnly }, async (req, reply) => {
    const body = createStoreSchema.parse(req.body);
    const store = await storeService.createStore(req.user!.sub, body);
    return sendSuccess(req, reply, { store }, 201);
  });

  app.get('/api/v1/employer/stores', { preHandler: employerOnly }, async (req, reply) => {
    const stores = await storeService.listEmployerStores(req.user!.sub);
    return sendSuccess(req, reply, { stores }, 200);
  });

  app.patch(
    '/api/v1/employer/stores/:storeId',
    { preHandler: employerOnly },
    async (req, reply) => {
      const { storeId } = storeIdParamsSchema.parse(req.params);
      const body = updateStoreSchema.parse(req.body);
      const store = await storeService.updateStore(req.user!.sub, storeId, body);
      return sendSuccess(req, reply, { store }, 200);
    },
  );

  app.get(
    '/api/v1/employer/stores/:storeId/qr-seed',
    { preHandler: employerOnly },
    async (req, reply) => {
      const { storeId } = storeIdParamsSchema.parse(req.params);
      const qrSeed = await qrService.getStoreQrSeed(req.user!.sub, storeId);
      return sendSuccess(req, reply, qrSeed, 200);
    },
  );
}
