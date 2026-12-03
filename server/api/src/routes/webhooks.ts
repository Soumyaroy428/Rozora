import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AppError } from '../lib/errors.js';
import { sendSuccess } from '../lib/response.js';
import { type PayinService, verifyHmacSha256 } from '../services/payin-service.js';
import { type PayoutService } from '../services/payout-service.js';

const payinWebhookPayloadSchema = z.object({
  event: z.literal('PAYMENT_SUCCESS'),
  gatewayPaymentId: z.string().min(1),
  employerId: z.string().uuid(),
  amountPaise: z.number().int().positive(),
});

const payoutWebhookPayloadSchema = z.object({
  event: z.enum([
    'TRANSFER_SUCCESS',
    'TRANSFER_FAILED',
    'TRANSFER_REVERSED',
    'TRANSFER_PROCESSING',
  ]),
  idempotencyKey: z.string().min(1),
  gatewayTransferId: z.string().optional(),
  utrNumber: z.string().optional(),
  failureReason: z.string().optional(),
});

export function registerWebhookRoutes(
  app: FastifyInstance,
  payinService: PayinService,
  payoutService: PayoutService,
  secrets: { cashfreeWebhookSecret: string; razorpayWebhookSecret: string },
): void {
  app.register(async (scope) => {
    // Preserve exact raw bytes for HMAC-SHA256 verification before JSON parsing
    scope.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, body, done) => {
      done(null, body);
    });

    scope.post('/api/v1/webhooks/cashfree/payin', async (req, reply) => {
      const rawBody = req.body as Buffer;
      const sig = req.headers['x-webhook-signature'];
      const signature = typeof sig === 'string' ? sig : undefined;

      if (!verifyHmacSha256(rawBody, signature, secrets.cashfreeWebhookSecret)) {
        throw new AppError(401, 'WEBHOOK_SIGNATURE_INVALID', 'Invalid Cashfree webhook signature');
      }

      const payload = payinWebhookPayloadSchema.parse(JSON.parse(rawBody.toString('utf8')));
      const result = await payinService.settleVerifiedPayin({
        gateway: 'CASHFREE',
        gatewayPaymentId: payload.gatewayPaymentId,
        employerId: payload.employerId,
        amountPaise: BigInt(payload.amountPaise),
      });

      return sendSuccess(req, reply, result, 200);
    });

    scope.post('/api/v1/webhooks/razorpay/payin', async (req, reply) => {
      const rawBody = req.body as Buffer;
      const sig = req.headers['x-razorpay-signature'];
      const signature = typeof sig === 'string' ? sig : undefined;

      if (!verifyHmacSha256(rawBody, signature, secrets.razorpayWebhookSecret)) {
        throw new AppError(401, 'WEBHOOK_SIGNATURE_INVALID', 'Invalid Razorpay webhook signature');
      }

      const payload = payinWebhookPayloadSchema.parse(JSON.parse(rawBody.toString('utf8')));
      const result = await payinService.settleVerifiedPayin({
        gateway: 'RAZORPAY',
        gatewayPaymentId: payload.gatewayPaymentId,
        employerId: payload.employerId,
        amountPaise: BigInt(payload.amountPaise),
      });

      return sendSuccess(req, reply, result, 200);
    });

    scope.post('/api/v1/webhooks/cashfree/payout', async (req, reply) => {
      const rawBody = req.body as Buffer;
      const sig = req.headers['x-webhook-signature'];
      const signature = typeof sig === 'string' ? sig : undefined;

      if (!verifyHmacSha256(rawBody, signature, secrets.cashfreeWebhookSecret)) {
        throw new AppError(401, 'WEBHOOK_SIGNATURE_INVALID', 'Invalid Cashfree webhook signature');
      }

      const payload = payoutWebhookPayloadSchema.parse(JSON.parse(rawBody.toString('utf8')));
      const result = await payoutService.handlePayoutWebhook(payload);
      return sendSuccess(req, reply, result, 200);
    });
  });
}
