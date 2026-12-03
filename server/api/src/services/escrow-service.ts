import { LedgerError, LedgerService, type Prisma, type PrismaClient } from '@rozora/db';
import { AppError } from '../lib/errors.js';

export class EscrowService {
  private readonly ledger: LedgerService;

  constructor(private readonly prisma: PrismaClient) {
    this.ledger = new LedgerService(prisma);
  }

  private async getOrCreateAccount(
    ownerId: string | null,
    accountType:
      'EMPLOYER_WALLET' | 'ESCROW_HOLD' | 'WORKER_PAYABLE' | 'PLATFORM_REVENUE' | 'GST_PAYABLE',
    tx?: Prisma.TransactionClient,
  ): Promise<string> {
    const client = tx ?? this.prisma;
    if (ownerId === null) {
      const sys = await client.ledgerAccount.findFirst({
        where: { ownerId: null, accountType },
        select: { id: true },
      });
      if (sys) return sys.id;
      const created = await client.ledgerAccount.create({
        data: { ownerId: null, accountType, balancePaise: 0n },
        select: { id: true },
      });
      return created.id;
    }

    const acc = await client.ledgerAccount.upsert({
      where: { ownerId_accountType: { ownerId, accountType } },
      update: {},
      create: { ownerId, accountType, balancePaise: 0n },
      select: { id: true },
    });
    return acc.id;
  }

  async ensureEmployerAccounts(employerId: string): Promise<{
    walletAccountId: string;
    escrowAccountId: string;
  }> {
    const [walletAccountId, escrowAccountId] = await Promise.all([
      this.getOrCreateAccount(employerId, 'EMPLOYER_WALLET'),
      this.getOrCreateAccount(employerId, 'ESCROW_HOLD'),
    ]);
    return { walletAccountId, escrowAccountId };
  }

  async getEmployerBalances(employerId: string): Promise<{
    walletBalancePaise: number;
    escrowBalancePaise: number;
  }> {
    const { walletAccountId, escrowAccountId } = await this.ensureEmployerAccounts(employerId);
    const [wallet, escrow] = await Promise.all([
      this.prisma.ledgerAccount.findUniqueOrThrow({
        where: { id: walletAccountId },
        select: { balancePaise: true },
      }),
      this.prisma.ledgerAccount.findUniqueOrThrow({
        where: { id: escrowAccountId },
        select: { balancePaise: true },
      }),
    ]);

    return {
      walletBalancePaise: Number(wallet.balancePaise),
      escrowBalancePaise: Number(escrow.balancePaise),
    };
  }

  async holdShiftEscrow(input: {
    employerId: string;
    shiftId: string;
    totalCostPaise: bigint;
  }): Promise<{ transactionId: string; idempotentReplay: boolean }> {
    const { walletAccountId, escrowAccountId } = await this.ensureEmployerAccounts(
      input.employerId,
    );
    try {
      return await this.ledger.commitBalancedTransaction({
        idempotencyKey: `escrow_hold_${input.shiftId}`,
        referenceType: 'SHIFT_ESCROW',
        referenceId: input.shiftId,
        description: `Escrow hold for shift ${input.shiftId}`,
        entries: [
          {
            accountId: walletAccountId,
            amountPaise: -input.totalCostPaise,
            requireNonNegativeBalance: true,
          },
          { accountId: escrowAccountId, amountPaise: input.totalCostPaise },
        ],
      });
    } catch (err) {
      if (err instanceof LedgerError && err.code === 'INSUFFICIENT_WALLET_BALANCE') {
        throw new AppError(
          402,
          'INSUFFICIENT_WALLET_BALANCE',
          'Insufficient employer wallet balance',
        );
      }
      throw err;
    }
  }

  async releaseShiftRefund(input: {
    employerId: string;
    shiftId: string;
    refundPaise: bigint;
  }): Promise<{ transactionId: string; idempotentReplay: boolean }> {
    const { walletAccountId, escrowAccountId } = await this.ensureEmployerAccounts(
      input.employerId,
    );
    return this.ledger.commitBalancedTransaction({
      idempotencyKey: `escrow_refund_${input.shiftId}`,
      referenceType: 'REFUND',
      referenceId: input.shiftId,
      description: `Escrow refund for shift ${input.shiftId}`,
      entries: [
        {
          accountId: escrowAccountId,
          amountPaise: -input.refundPaise,
          requireNonNegativeBalance: true,
        },
        { accountId: walletAccountId, amountPaise: input.refundPaise },
      ],
    });
  }

  async settleShiftBooking(input: {
    employerId: string;
    workerId: string;
    bookingId: string;
    totalEscrowPaise: bigint;
    workerWagePaise: bigint;
    platformFeePaise: bigint;
    gstPaise: bigint;
  }): Promise<{ transactionId: string; idempotentReplay: boolean }> {
    const { walletAccountId, escrowAccountId } = await this.ensureEmployerAccounts(
      input.employerId,
    );
    const [workerPayableId, platformRevId, gstPayableId] = await Promise.all([
      this.getOrCreateAccount(input.workerId, 'WORKER_PAYABLE'),
      this.getOrCreateAccount(null, 'PLATFORM_REVENUE'),
      this.getOrCreateAccount(null, 'GST_PAYABLE'),
    ]);

    const allocated = input.workerWagePaise + input.platformFeePaise + input.gstPaise;
    const proRataRefundPaise = input.totalEscrowPaise - allocated;
    if (proRataRefundPaise < 0n) {
      throw new AppError(422, 'INVALID_SETTLEMENT_AMOUNTS', 'Settlement exceeds held escrow');
    }

    const entries = [
      {
        accountId: escrowAccountId,
        amountPaise: -input.totalEscrowPaise,
        requireNonNegativeBalance: true,
      },
      { accountId: workerPayableId, amountPaise: input.workerWagePaise },
      { accountId: platformRevId, amountPaise: input.platformFeePaise },
      { accountId: gstPayableId, amountPaise: input.gstPaise },
    ];

    if (proRataRefundPaise > 0n) {
      entries.push({ accountId: walletAccountId, amountPaise: proRataRefundPaise });
    }

    return this.ledger.commitBalancedTransaction({
      idempotencyKey: `shift_settlement_${input.bookingId}`,
      referenceType: 'SHIFT_SETTLEMENT',
      referenceId: input.bookingId,
      description: `Settlement for booking ${input.bookingId}`,
      entries,
    });
  }
}
