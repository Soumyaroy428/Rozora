import { createShiftSchema, nearbyShiftsQuerySchema, updateShiftSchema } from '@rozora/validators';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError } from '../lib/errors.js';
import { sendSuccess } from '../lib/response.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { type DiscoveryService } from '../services/discovery-service.js';
import { type SessionService } from '../services/session-service.js';
import { type ShiftService } from '../services/shift-service.js';

const shiftIdParamsSchema = z.object({
  shiftId: z.string().uuid(),
});

export function registerShiftRoutes(
  app: FastifyInstance,
  shiftService: ShiftService,
  discoveryService: DiscoveryService,
  sessionService: SessionService,
): void {
  const requireAuth = authenticate(sessionService);
  const employerOnly = [requireAuth, requireRole('EMPLOYER')];

  app.get(
    '/api/v1/shifts/nearby',
    { preHandler: [requireAuth, requireRole('WORKER')] },
    async (req, reply) => {
      const query = nearbyShiftsQuerySchema.parse(req.query);
      const shifts = await discoveryService.findNearbyShifts(req.user!.sub, query);
      return sendSuccess(req, reply, { shifts }, 200);
    },
  );

  app.get(
    '/api/v1/shifts/open',
    { preHandler: [requireAuth, requireRole('WORKER')] },
    async (req, reply) => {
      const shifts = await discoveryService.findNearbyShifts(req.user!.sub, {
        lat: 22.5726,
        lng: 88.432,
        radiusKm: 500,
        excludeClassConflicts: false,
      });
      return sendSuccess(req, reply, { shifts }, 200);
    },
  );

  app.post('/api/v1/shifts', { preHandler: employerOnly }, async (req, reply) => {
    const idempotencyKey = req.headers['idempotency-key'];
    if (typeof idempotencyKey !== 'string' || idempotencyKey.trim().length < 8) {
      throw new AppError(400, 'MISSING_IDEMPOTENCY_KEY', 'Idempotency-Key header is required');
    }
    const body = createShiftSchema.parse(req.body);
    const shift = await shiftService.publishShift(req.user!.sub, body);
    return sendSuccess(req, reply, { shift }, 201);
  });

  app.get('/api/v1/employer/shifts', { preHandler: employerOnly }, async (req, reply) => {
    const shifts = await shiftService.listEmployerShifts(req.user!.sub);
    return sendSuccess(req, reply, { shifts }, 200);
  });

  app.patch('/api/v1/shifts/:shiftId', { preHandler: employerOnly }, async (req, reply) => {
    const { shiftId } = shiftIdParamsSchema.parse(req.params);
    const body = updateShiftSchema.parse(req.body);
    const shift = await shiftService.editShift(req.user!.sub, shiftId, body);
    return sendSuccess(req, reply, { shift }, 200);
  });

  app.post('/api/v1/shifts/:shiftId/cancel', { preHandler: employerOnly }, async (req, reply) => {
    const { shiftId } = shiftIdParamsSchema.parse(req.params);
    const shift = await shiftService.cancelShift(req.user!.sub, shiftId);
    return sendSuccess(req, reply, { shift }, 200);
  });
}
