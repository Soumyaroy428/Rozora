import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError } from '../lib/errors.js';
import { sendSuccess } from '../lib/response.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { type BookingService } from '../services/booking-service.js';
import { type SessionService } from '../services/session-service.js';

const shiftIdParamsSchema = z.object({ shiftId: z.string().uuid() });
const bookingIdParamsSchema = z.object({ bookingId: z.string().uuid() });

export function registerBookingRoutes(
  app: FastifyInstance,
  bookingService: BookingService,
  sessionService: SessionService,
): void {
  const requireAuth = authenticate(sessionService);
  const workerOnly = [requireAuth, requireRole('WORKER')];

  app.post('/api/v1/shifts/:shiftId/claim', { preHandler: workerOnly }, async (req, reply) => {
    const idempotencyKey = req.headers['idempotency-key'];
    if (typeof idempotencyKey !== 'string' || idempotencyKey.trim().length < 8) {
      throw new AppError(400, 'MISSING_IDEMPOTENCY_KEY', 'Idempotency-Key header is required');
    }
    const { shiftId } = shiftIdParamsSchema.parse(req.params);
    const result = await bookingService.claimShift(req.user!.sub, shiftId);
    return sendSuccess(req, reply, result, 201);
  });

  app.get('/api/v1/bookings', { preHandler: workerOnly }, async (req, reply) => {
    const bookings = await bookingService.listWorkerBookings(req.user!.sub);
    return sendSuccess(req, reply, { bookings }, 200);
  });

  app.post('/api/v1/bookings/:bookingId/cancel', { preHandler: workerOnly }, async (req, reply) => {
    const { bookingId } = bookingIdParamsSchema.parse(req.params);
    const result = await bookingService.cancelBooking(req.user!.sub, bookingId);
    return sendSuccess(req, reply, result, 200);
  });
}
