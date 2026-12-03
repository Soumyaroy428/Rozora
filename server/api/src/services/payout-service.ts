import { LedgerService, type PayoutStatus, type PrismaClient } from '@rozora/db';
import { Queue } from 'bullmq';
import { type Redis } from 'ioredis';
import { AppError } from '../lib/errors.js';

export const UPI_PAYOUTS_QUEUE = 'upi-payouts';

export interface UpiPayoutJobPayload {
  payoutId: string;
  bookingId: string;
  workerId: string;
  idempotencyKey: string;
  amountPaise: string;
  upiVpa: string;
  correlationId: string;
}

export class PayoutService {
  private readonly ledger: LedgerService;
  private readonly queue: Queue<UpiPayoutJobPayload>;

  constructor(
    private readonly prisma: PrismaClient,
    redis: Redis,
  ) {
    this.ledger = new LedgerService(prisma);
    this.queue = new Queue<UpiPayoutJobPayload>(UPI_PAYOUTS_QUEUE, {
      connection: redis,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 10_000 },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    });
  }

  async close(): Promise<void> {
    await this.queue.close();
  }

  async enqueuePayout(input: {
    bookingId: string;
    workerId: string;
    amountPaise: bigint;
    upiVpa: string;
    correlationId: string;
  }): Promise<{ payoutId: string; idempotencyKey: string; status: PayoutStatus }> {
    const idempotencyKey = `payout_booking_${input.bookingId}`;

    const payout = await this.prisma.payout.upsert({
      where: { bookingId: input.bookingId },
      update: {},
      create: {
        bookingId: input.bookingId,
        workerId: input.workerId,
        idempotencyKey,
        amountPaise: input.amountPaise,
        upiVpa: input.upiVpa,
        status: 'PENDING',
        gatewayProvider: 'CASHFREE',
      },
      select: { id: true, idempotencyKey: true, status: true },
    });

    if (payout.status === 'PENDING') {
      await this.queue.add(
        'dispatch-upi-payout',
        {
          payoutId: payout.id,
          bookingId: input.bookingId,
          workerId: input.workerId,
          idempotencyKey: payout.idempotencyKey,
          amountPaise: input.amountPaise.toString(),
          upiVpa: input.upiVpa,
          correlationId: input.correlationId,
        },
        { jobId: payout.idempotencyKey },
      );
    }

    return {
      payoutId: payout.id,
      idempotencyKey: payout.idempotencyKey,
      status: payout.status,
    };
  }

  async handlePayoutWebhook(input: {
    event: 'TRANSFER_SUCCESS' | 'TRANSFER_FAILED' | 'TRANSFER_REVERSED' | 'TRANSFER_PROCESSING';
    idempotencyKey: string;
    gatewayTransferId?: string;
    utrNumber?: string;
    failureReason?: string;
  }): Promise<{ status: PayoutStatus; utrNumber: string | null; ignored: boolean }> {
    const payout = await this.prisma.payout.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });

    if (!payout) {
      throw new AppError(404, 'PAYOUT_NOT_FOUND', `Payout ${input.idempotencyKey} not found`);
    }

    // Ignore stale PROCESSING or duplicate SUCCESS events cleanly (Suite D)
    if (
      payout.status === 'SUCCESS' &&
      (input.event === 'TRANSFER_PROCESSING' || input.event === 'TRANSFER_SUCCESS')
    ) {
      return { status: payout.status, utrNumber: payout.utrNumber, ignored: true };
    }

    if (input.event === 'TRANSFER_PROCESSING') {
      if (payout.status === 'PENDING') {
        const updated = await this.prisma.payout.update({
          where: { id: payout.id },
          data: {
            status: 'PROCESSING',
            gatewayTransferId: input.gatewayTransferId ?? payout.gatewayTransferId,
          },
          select: { status: true, utrNumber: true },
        });
        return { ...updated, ignored: false };
      }
      return { status: payout.status, utrNumber: payout.utrNumber, ignored: true };
    }

    if (input.event === 'TRANSFER_FAILED') {
      const updated = await this.prisma.payout.update({
        where: { id: payout.id },
        data: {
          status: 'FAILED',
          failureReason: input.failureReason ?? 'Gateway transfer failed',
          retryCount: { increment: 1 },
        },
        select: { status: true, utrNumber: true },
      });
      return { ...updated, ignored: false };
    }

    if (input.event === 'TRANSFER_REVERSED') {
      const updated = await this.prisma.payout.update({
        where: { id: payout.id },
        data: {
          status: 'REVERSED',
          failureReason: input.failureReason ?? 'Beneficiary bank reversed transfer',
        },
        select: { status: true, utrNumber: true },
      });
      return { ...updated, ignored: false };
    }

    // TRANSFER_SUCCESS: commit WORKER_PAYABLE -> BANK_SETTLEMENT idempotently
    const workerPayable = await this.prisma.ledgerAccount.findUnique({
      where: { ownerId_accountType: { ownerId: payout.workerId, accountType: 'WORKER_PAYABLE' } },
      select: { id: true },
    });
    const bankSettlement = await this.prisma.ledgerAccount.findFirst({
      where: { ownerId: null, accountType: 'BANK_SETTLEMENT' },
      select: { id: true },
    });

    if (!workerPayable || !bankSettlement) {
      throw new AppError(
        500,
        'LEDGER_ACCOUNT_NOT_FOUND',
        'Required payout ledger accounts missing',
      );
    }

    await this.ledger.commitBalancedTransaction({
      idempotencyKey: `upi_payout_${payout.idempotencyKey}`,
      referenceType: 'UPI_PAYOUT',
      referenceId: payout.id,
      description: `UPI payout settled UTR ${input.utrNumber ?? 'N/A'}`,
      entries: [
        { accountId: workerPayable.id, amountPaise: -payout.amountPaise },
        { accountId: bankSettlement.id, amountPaise: payout.amountPaise },
      ],
    });

    const updated = await this.prisma.payout.update({
      where: { id: payout.id },
      data: {
        status: 'SUCCESS',
        gatewayTransferId: input.gatewayTransferId ?? payout.gatewayTransferId,
        utrNumber: input.utrNumber ?? payout.utrNumber,
      },
      select: { status: true, utrNumber: true },
    });

    return { ...updated, ignored: false };
  }
}
