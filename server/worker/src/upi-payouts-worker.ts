import { type PrismaClient } from '@rozora/db';
import { Worker } from 'bullmq';
import { type Redis } from 'ioredis';

export interface PayoutGatewayAdapter {
  initiateUpiTransfer(input: {
    idempotencyKey: string;
    amountPaise: string;
    upiVpa: string;
  }): Promise<{ gatewayTransferId: string }>;
}

export class SandboxPayoutAdapter implements PayoutGatewayAdapter {
  async initiateUpiTransfer(input: {
    idempotencyKey: string;
  }): Promise<{ gatewayTransferId: string }> {
    return { gatewayTransferId: `cf_tr_${input.idempotencyKey.slice(0, 16)}` };
  }
}

export function createUpiPayoutsWorker(
  prisma: PrismaClient,
  redis: Redis,
  adapter: PayoutGatewayAdapter = new SandboxPayoutAdapter(),
) {
  return new Worker(
    'upi-payouts',
    async (job) => {
      const { payoutId, idempotencyKey, amountPaise, upiVpa } = job.data as {
        payoutId: string;
        idempotencyKey: string;
        amountPaise: string;
        upiVpa: string;
      };

      // External gateway call happens outside any DB transaction (RZ-OPS-001)
      const { gatewayTransferId } = await adapter.initiateUpiTransfer({
        idempotencyKey,
        amountPaise,
        upiVpa,
      });

      await prisma.payout.updateMany({
        where: { id: payoutId, status: 'PENDING' },
        data: { status: 'PROCESSING', gatewayTransferId },
      });

      return { gatewayTransferId };
    },
    { connection: redis },
  );
}
