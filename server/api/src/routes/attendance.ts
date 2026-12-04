import { type FastifyInstance } from 'fastify';
import { z } from 'zod';
import { sendSuccess } from '../lib/response.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { type AttendanceService } from '../services/attendance-service.js';
import { type SessionService } from '../services/session-service.js';
import { type StorageService } from '../services/storage-service.js';

const uploadUrlBodySchema = z.object({
  bookingId: z.string().uuid(),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
});

const readUrlQuerySchema = z.object({
  objectKey: z.string().min(1),
});

export function registerAttendanceRoutes(
  app: FastifyInstance,
  storageService: StorageService,
  _attendanceService: AttendanceService,
  sessionService: SessionService,
): void {
  const workerOnly = [authenticate(sessionService), requireRole('WORKER')];
  const employerOrAdmin = [authenticate(sessionService), requireRole('EMPLOYER', 'ADMIN')];

  app.post(
    '/api/v1/attendance/selfie-upload-url',
    { preHandler: workerOnly },
    async (req, reply) => {
      const body = uploadUrlBodySchema.parse(req.body);
      const signed = storageService.createSignedUploadUrl(body);
      return sendSuccess(req, reply, signed, 200);
    },
  );

  app.get(
    '/api/v1/attendance/selfie-read-url',
    { preHandler: employerOrAdmin },
    async (req, reply) => {
      const query = readUrlQuerySchema.parse(req.query);
      const signed = storageService.createSignedReadUrl({ objectKey: query.objectKey });
      return sendSuccess(req, reply, signed, 200);
    },
  );
}
