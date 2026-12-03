import type { FastifyInstance } from 'fastify';
import { sendSuccess } from '../lib/response.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { type EscrowService } from '../services/escrow-service.js';
import { type SessionService } from '../services/session-service.js';

export function registerWalletRoutes(
  app: FastifyInstance,
  escrowService: EscrowService,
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
}
