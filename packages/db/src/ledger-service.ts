import {
  type AccountType,
  type Prisma,
  type PrismaClient,
  type ReferenceType,
} from '@prisma/client';

export type LedgerErrorCode =
  | 'UNBALANCED_LEDGER_TRANSACTION'
  | 'ZERO_AMOUNT_ENTRY'
  | 'LEDGER_ACCOUNT_NOT_FOUND'
  | 'INSUFFICIENT_WALLET_BALANCE';

export class LedgerError extends Error {
  public readonly code: LedgerErrorCode;

  constructor(code: LedgerErrorCode, message: string) {
    super(message);
    this.name = 'LedgerError';
    this.code = code;
  }
}

export interface LedgerEntryInput {
  accountId: string;
  amountPaise: bigint;
  /** When true, rejects the transaction if this account's resulting balance would be < 0n. */
  requireNonNegativeBalance?: boolean;
}

export interface CommitBalancedTransactionInput {
  idempotencyKey: string;
  referenceType: ReferenceType;
  referenceId: string;
  description?: string;
  entries: LedgerEntryInput[];
}

export interface CommitBalancedTransactionResult {
  transactionId: string;
  idempotencyKey: string;
  idempotentReplay: boolean;
}

interface LockedAccountRow {
  id: string;
  account_type: AccountType;
  balance_paise: bigint;
}

export class LedgerService {
  constructor(private readonly prisma: PrismaClient) {}

  async commitBalancedTransaction(
    input: CommitBalancedTransactionInput,
    existingTx?: Prisma.TransactionClient,
  ): Promise<CommitBalancedTransactionResult> {
    if (input.entries.length < 2) {
      throw new LedgerError(
        'UNBALANCED_LEDGER_TRANSACTION',
        'A double-entry transaction requires at least 2 entries',
      );
    }

    let sum = 0n;
    for (const entry of input.entries) {
      if (entry.amountPaise === 0n) {
        throw new LedgerError('ZERO_AMOUNT_ENTRY', 'Ledger entry amountPaise cannot be 0n');
      }
      sum += entry.amountPaise;
    }

    if (sum !== 0n) {
      throw new LedgerError(
        'UNBALANCED_LEDGER_TRANSACTION',
        `Ledger transaction is unbalanced: sum=${sum.toString()} paise`,
      );
    }

    const runInTx = async (
      tx: Prisma.TransactionClient,
    ): Promise<CommitBalancedTransactionResult> => {
      const existing = await tx.ledgerTransaction.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: { id: true, idempotencyKey: true },
      });

      if (existing) {
        return {
          transactionId: existing.id,
          idempotencyKey: existing.idempotencyKey,
          idempotentReplay: true,
        };
      }

      // Aggregate net delta per account and track non-negative balance requirements
      const deltaByAccount = new Map<string, bigint>();
      const nonNegativeAccounts = new Set<string>();
      for (const entry of input.entries) {
        deltaByAccount.set(
          entry.accountId,
          (deltaByAccount.get(entry.accountId) ?? 0n) + entry.amountPaise,
        );
        if (entry.requireNonNegativeBalance) {
          nonNegativeAccounts.add(entry.accountId);
        }
      }

      // Deterministic UUID sort order prevents PostgreSQL deadlocks under concurrency
      const sortedAccountIds = [...deltaByAccount.keys()].sort((a, b) => a.localeCompare(b));

      const lockedRows = await tx.$queryRaw<LockedAccountRow[]>`
        SELECT id, account_type, balance_paise
        FROM ledger_accounts
        WHERE id = ANY(${sortedAccountIds}::uuid[])
        ORDER BY id ASC
        FOR UPDATE
      `;

      if (lockedRows.length !== sortedAccountIds.length) {
        throw new LedgerError(
          'LEDGER_ACCOUNT_NOT_FOUND',
          'One or more target ledger_accounts do not exist',
        );
      }

      const lockedMap = new Map(lockedRows.map((row) => [row.id, row]));
      for (const accountId of nonNegativeAccounts) {
        const row = lockedMap.get(accountId)!;
        const delta = deltaByAccount.get(accountId) ?? 0n;
        const nextBalance = BigInt(row.balance_paise) + delta;
        if (nextBalance < 0n) {
          throw new LedgerError(
            'INSUFFICIENT_WALLET_BALANCE',
            `Insufficient balance on account ${accountId}`,
          );
        }
      }

      const createdTx = await tx.ledgerTransaction.create({
        data: {
          idempotencyKey: input.idempotencyKey,
          referenceType: input.referenceType,
          referenceId: input.referenceId,
          description: input.description,
          entries: {
            create: input.entries.map((e) => ({
              accountId: e.accountId,
              amountPaise: e.amountPaise,
            })),
          },
        },
        select: { id: true, idempotencyKey: true },
      });

      for (const accountId of sortedAccountIds) {
        const delta = deltaByAccount.get(accountId) ?? 0n;
        if (delta !== 0n) {
          await tx.ledgerAccount.update({
            where: { id: accountId },
            data: { balancePaise: { increment: delta } },
          });
        }
      }

      return {
        transactionId: createdTx.id,
        idempotencyKey: createdTx.idempotencyKey,
        idempotentReplay: false,
      };
    };

    if (existingTx) {
      return runInTx(existingTx);
    }

    try {
      return await this.prisma.$transaction(runInTx);
    } catch (err: unknown) {
      // Handle concurrent race on identical idempotencyKey (PostgreSQL unique violation P2002)
      const isUniqueViolation =
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: string }).code === 'P2002';

      if (isUniqueViolation) {
        const existing = await this.prisma.ledgerTransaction.findUnique({
          where: { idempotencyKey: input.idempotencyKey },
          select: { id: true, idempotencyKey: true },
        });
        if (existing) {
          return {
            transactionId: existing.id,
            idempotencyKey: existing.idempotencyKey,
            idempotentReplay: true,
          };
        }
      }
      throw err;
    }
  }

  async auditAccount(accountId: string): Promise<{
    accountId: string;
    cachedBalancePaise: bigint;
    computedEntriesSumPaise: bigint;
    driftPaise: bigint;
  }> {
    const account = await this.prisma.ledgerAccount.findUnique({
      where: { id: accountId },
      select: { id: true, balancePaise: true },
    });

    if (!account) {
      throw new LedgerError('LEDGER_ACCOUNT_NOT_FOUND', `Ledger account ${accountId} not found`);
    }

    const agg = await this.prisma.ledgerEntry.aggregate({
      where: { accountId },
      _sum: { amountPaise: true },
    });

    const computedEntriesSumPaise = agg._sum.amountPaise ?? 0n;
    const driftPaise = account.balancePaise - computedEntriesSumPaise;

    return {
      accountId: account.id,
      cachedBalancePaise: account.balancePaise,
      computedEntriesSumPaise,
      driftPaise,
    };
  }
}
