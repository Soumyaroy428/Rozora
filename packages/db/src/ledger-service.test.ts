import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEV_FIXTURE_IDS } from './fixtures.js';
import { createPrismaClient } from './index.js';
import { LedgerError, LedgerService } from './ledger-service.js';

describe('Suite A: LedgerService Double-Entry Invariants', () => {
  const prisma = createPrismaClient();
  const ledger = new LedgerService(prisma);
  let walletId: string;
  let escrowId: string;

  beforeAll(async () => {
    walletId = DEV_FIXTURE_IDS.employerWalletAccountId;
    escrowId = DEV_FIXTURE_IDS.employerEscrowAccountId;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('throws UNBALANCED_LEDGER_TRANSACTION when SUM(entries) !== 0n', async () => {
    await expect(
      ledger.commitBalancedTransaction({
        idempotencyKey: `test_unbalanced_${randomUUID()}`,
        referenceType: 'SHIFT_ESCROW',
        referenceId: randomUUID(),
        entries: [
          { accountId: walletId, amountPaise: -10_000n },
          { accountId: escrowId, amountPaise: 9_999n },
        ],
      }),
    ).rejects.toMatchObject({ code: 'UNBALANCED_LEDGER_TRANSACTION' });
  });

  it('throws ZERO_AMOUNT_ENTRY when any entry is 0n', async () => {
    await expect(
      ledger.commitBalancedTransaction({
        idempotencyKey: `test_zero_${randomUUID()}`,
        referenceType: 'SHIFT_ESCROW',
        referenceId: randomUUID(),
        entries: [
          { accountId: walletId, amountPaise: 0n },
          { accountId: escrowId, amountPaise: 0n },
        ],
      }),
    ).rejects.toBeInstanceOf(LedgerError);
  });

  it('enforces idempotencyKey and prevents double-debiting', async () => {
    const key = `test_idem_${randomUUID()}`;
    const refId = randomUUID();

    const first = await ledger.commitBalancedTransaction({
      idempotencyKey: key,
      referenceType: 'SHIFT_ESCROW',
      referenceId: refId,
      entries: [
        { accountId: walletId, amountPaise: -1_000n, requireNonNegativeBalance: true },
        { accountId: escrowId, amountPaise: 1_000n },
      ],
    });
    expect(first.idempotentReplay).toBe(false);

    const replay = await ledger.commitBalancedTransaction({
      idempotencyKey: key,
      referenceType: 'SHIFT_ESCROW',
      referenceId: refId,
      entries: [
        { accountId: walletId, amountPaise: -1_000n, requireNonNegativeBalance: true },
        { accountId: escrowId, amountPaise: 1_000n },
      ],
    });
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.transactionId).toBe(first.transactionId);

    // Refund the 1_000n back so seeded balance stays clean
    await ledger.commitBalancedTransaction({
      idempotencyKey: `test_refund_${randomUUID()}`,
      referenceType: 'REFUND',
      referenceId: refId,
      entries: [
        { accountId: escrowId, amountPaise: -1_000n, requireNonNegativeBalance: true },
        { accountId: walletId, amountPaise: 1_000n },
      ],
    });
  });

  it('blocks debit with INSUFFICIENT_WALLET_BALANCE without partial writes', async () => {
    const key = `test_insuff_${randomUUID()}`;
    await expect(
      ledger.commitBalancedTransaction({
        idempotencyKey: key,
        referenceType: 'SHIFT_ESCROW',
        referenceId: randomUUID(),
        entries: [
          { accountId: walletId, amountPaise: -999_999_999n, requireNonNegativeBalance: true },
          { accountId: escrowId, amountPaise: 999_999_999n },
        ],
      }),
    ).rejects.toMatchObject({ code: 'INSUFFICIENT_WALLET_BALANCE' });

    const tx = await prisma.ledgerTransaction.findUnique({ where: { idempotencyKey: key } });
    expect(tx).toBeNull();
  });

  it('handles concurrent opposite-direction transactions without deadlocks and zero drift', async () => {
    const refId = randomUUID();
    const ops = [
      ledger.commitBalancedTransaction({
        idempotencyKey: `test_conc_a_${randomUUID()}`,
        referenceType: 'SHIFT_ESCROW',
        referenceId: refId,
        entries: [
          { accountId: walletId, amountPaise: -500n, requireNonNegativeBalance: true },
          { accountId: escrowId, amountPaise: 500n },
        ],
      }),
      ledger.commitBalancedTransaction({
        idempotencyKey: `test_conc_b_${randomUUID()}`,
        referenceType: 'REFUND',
        referenceId: refId,
        entries: [
          { accountId: escrowId, amountPaise: -500n },
          { accountId: walletId, amountPaise: 500n },
        ],
      }),
    ];

    const results = await Promise.allSettled(ops);
    expect(results.every((r) => r.status === 'fulfilled')).toBe(true);

    const walletAudit = await ledger.auditAccount(walletId);
    const escrowAudit = await ledger.auditAccount(escrowId);
    expect(walletAudit.driftPaise).toBe(0n);
    expect(escrowAudit.driftPaise).toBe(0n);
  });
});
