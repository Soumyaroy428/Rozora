import { walletTopupSchema } from '@rozora/validators';
import type { FastifyInstance } from 'fastify';
import { AppError } from '../lib/errors.js';
import { sendSuccess } from '../lib/response.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { type EscrowService } from '../services/escrow-service.js';
import { type PayinService } from '../services/payin-service.js';
import { type SessionService } from '../services/session-service.js';

export function registerWalletRoutes(
  app: FastifyInstance,
  escrowService: EscrowService,
  payinService: PayinService,
  sessionService: SessionService,
): void {
  const requireAuth = authenticate(sessionService);

  app.get(
    '/api/v1/employer/wallet',
    { preHandler: [requireAuth, requireRole('EMPLOYER')] },
    async (req, reply) => {
      const balances = await escrowService.getEmployerBalances(req.user!.sub);
      return sendSuccess(req, reply, balances, 200);
    },
  );

  app.post(
    '/api/v1/wallet/topup',
    { preHandler: [requireAuth, requireRole('EMPLOYER')] },
    async (req, reply) => {
      const idempotencyKey = req.headers['idempotency-key'];
      if (typeof idempotencyKey !== 'string' || idempotencyKey.trim().length < 8) {
        throw new AppError(400, 'MISSING_IDEMPOTENCY_KEY', 'Idempotency-Key header is required');
      }
      const body = walletTopupSchema.parse(req.body);
      const order = await payinService.initiateTopup(
        req.user!.sub,
        body.amountPaise,
        idempotencyKey.trim(),
      );
      return sendSuccess(req, reply, order, 201);
    },
  );
}
