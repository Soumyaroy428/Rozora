/**
 * Reconciliation view readiness (CP-101).
 *
 * CP-101 requires backend reconciliation results and unmatched states shown
 * if available, balances never silently altered, and missing/mismatched
 * record display tested. The backend exposes no reconciliation result over
 * HTTP — the only primitive is a service-only per-account drift audit — so
 * this registry records the verified blockers instead of inventing results.
 *
 * Verified evidence (code is authoritative):
 * - No reconciliation model, enum, table or status exists in
 *   `packages/db/prisma/schema.prisma`, and no reconciliation route is
 *   registered. The only `/api/v1/admin/*` route is
 *   `GET /api/v1/admin/ping`; `docs/FRONTEND_API_MAPPING.md` has no
 *   reconciliation row (audit-log reads are correctly `MISSING_BACKEND_API`,
 *   GAP-02).
 * - The sole reconciliation primitive is `LedgerService.auditAccount`
 *   (packages/db/src/ledger-service.ts): it loads the cached
 *   `balancePaise`, aggregates `SUM(amountPaise)` over the account's
 *   entries (`?? 0n` when empty) and returns
 *   `driftPaise = cached - computed` (all BigInt alongside `accountId`).
 *   A missing account throws `LEDGER_ACCOUNT_NOT_FOUND`. It performs **no
 *   writes**. Its only callers are tests — no route, job, cron or UI invokes
 *   it, and no scheduled reconciliation run exists.
 * - Balance writers are narrow: accounts are created/upserted with `0n`
 *   (escrow/pay-in `getOrCreateAccount` paths), and the single update site
 *   increments `balancePaise` by the net delta inside
 *   `commitBalancedTransaction` only. Nothing silently rewrites a balance to
 *   "fix" drift; drift, if it ever occurred (e.g. manual DB edits), would
 *   persist until a balanced correction transaction is committed.
 * - Matching between money movements and ledger rows hangs off idempotency
 *   keys, not a reconciliation table: pay-ins key on
 *   `payin_<gateway>_<gatewayPaymentId>`, escrow holds/refunds on
 *   `escrow_hold_<shiftId>` / `escrow_refund_<shiftId>`, settlements on
 *   `shift_settlement_<bookingId>`, payouts on `upi_payout_<payoutKey>`.
 *   Duplicate webhooks replay safely (pay-in credited once; payout single
 *   debit; stale post-success events ignored), which is the de-facto
 *   mismatch protection today.
 * - Tests (CI, Postgres + Redis): drift asserted `0n` in exactly three
 *   places (escrow hold→settle audit; concurrent ledger wallet + escrow
 *   audits). No test manufactures nonzero drift, asserts the
 *   `LEDGER_ACCOUNT_NOT_FOUND` path of `auditAccount`, or renders a
 *   missing/mismatched record — there is no endpoint to display one from.
 */

export type ReconciliationReadinessState = 'blocked';

export interface ReconciliationApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const RECONCILIATION_API_FACTS: readonly ReconciliationApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it returns no reconciliation data.',
  },
  {
    id: 'wallet.read',
    route: 'GET /api/v1/employer/wallet',
    guard: "requireRole('EMPLOYER')",
    verifiedIn: 'server/api/src/routes/wallet.ts',
    note: 'Owner-scoped balances only; it narrows BigInt paise via Number(...) and exposes no drift.',
  },
  {
    id: 'drift.audit',
    route: '— (service only, no HTTP route)',
    guard: 'Internal callers only (tests today)',
    verifiedIn: 'packages/db/src/ledger-service.ts',
    note: 'auditAccount returns cachedBalancePaise, computedEntriesSumPaise and driftPaise (BigInt) or throws LEDGER_ACCOUNT_NOT_FOUND. Read-only; no route invokes it.',
  },
  {
    id: 'ledger.writers',
    route: '— (service only, no HTTP route)',
    guard: 'PayinService / PayoutService / EscrowService',
    verifiedIn: 'packages/db/src/ledger-service.ts',
    note: 'commitBalancedTransaction is the only balance writer (increment by net delta inside the transaction). No fix-up or silent-alter path exists.',
  },
  {
    id: 'webhook.inputs',
    route: 'POST /api/v1/webhooks/cashfree/payin · /razorpay/payin · /cashfree/payout',
    guard: 'HMAC-SHA256 signature, 401 on mismatch',
    verifiedIn: 'server/api/src/routes/webhooks.ts',
    note: 'Gateway events are the matching inputs; idempotency keys absorb duplicates. No unmatched-event store exists.',
  },
];

export interface ReconciliationCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: ReconciliationReadinessState;
  reason: string;
}

export const RECONCILIATION_CAPABILITIES: readonly ReconciliationCapability[] = [
  {
    id: 'results.display',
    label: 'Reconciliation results',
    requestedBehaviour: 'Show per-account matched/drift results from the latest backend run.',
    state: 'blocked',
    reason:
      'No reconciliation run, result table or read route exists. auditAccount computes drift on demand in tests only.',
  },
  {
    id: 'unmatched.display',
    label: 'Unmatched states',
    requestedBehaviour: 'List payments/payouts/entries that failed to match their counterpart.',
    state: 'blocked',
    reason:
      'No unmatched state is persisted anywhere; matching is implicit in idempotency keys. There is nothing to list.',
  },
  {
    id: 'drift.display',
    label: 'Drift display',
    requestedBehaviour: 'Show cached balance, computed entries sum and driftPaise per account.',
    state: 'blocked',
    reason:
      'auditAccount returns exactly these BigInt fields, but no endpoint exposes them. The EMPLOYER wallet read shows a lossy Number balance instead.',
  },
  {
    id: 'missing.records',
    label: 'Missing-record handling',
    requestedBehaviour: 'Render missing accounts/records distinctly from zero-drift results.',
    state: 'blocked',
    reason:
      'auditAccount throws LEDGER_ACCOUNT_NOT_FOUND for a missing account, but no route maps that to a displayable state and no test asserts it.',
  },
  {
    id: 'run.freshness',
    label: 'Run history and freshness',
    requestedBehaviour: 'Show when reconciliation last ran and whether results are stale.',
    state: 'blocked',
    reason: 'There is no scheduled run (no cron/job) and no run timestamp to display.',
  },
];

export interface DriftFieldFact {
  id: string;
  field: string;
  computation: string;
  exposure: string;
}

export const DRIFT_FIELDS: readonly DriftFieldFact[] = [
  {
    id: 'cached',
    field: 'cachedBalancePaise',
    computation: 'LedgerAccount.balancePaise (cached snapshot column)',
    exposure: 'Display candidate (string paise) once an ADMIN read exists.',
  },
  {
    id: 'computed',
    field: 'computedEntriesSumPaise',
    computation: 'SUM(LedgerEntry.amountPaise) for the account; 0n when no entries exist',
    exposure: 'Display candidate (string paise) beside the cached balance.',
  },
  {
    id: 'drift',
    field: 'driftPaise',
    computation: 'cachedBalancePaise − computedEntriesSumPaise',
    exposure:
      'Display candidate (string paise, signed). Zero is the healthy state; nonzero must never be auto-corrected by the UI.',
  },
  {
    id: 'missing',
    field: 'accountId (unknown)',
    computation: 'auditAccount throws LEDGER_ACCOUNT_NOT_FOUND; no partial result is returned',
    exposure: 'Missing-record state once routed; today it is an exception path with no test.',
  },
];

export interface MatchingKeyFact {
  id: string;
  referenceType: string;
  idempotencyKeyPattern: string;
  referenceIdIs: string;
  writtenBy: string;
}

export const MATCHING_KEYS: readonly MatchingKeyFact[] = [
  {
    id: 'topup',
    referenceType: 'WALLET_TOPUP',
    idempotencyKeyPattern: 'payin_<gateway lowercase>_<gatewayPaymentId>',
    referenceIdIs: 'employerId',
    writtenBy: 'PayinService.settleVerifiedPayin',
  },
  {
    id: 'escrow',
    referenceType: 'SHIFT_ESCROW',
    idempotencyKeyPattern: 'escrow_hold_<shiftId>',
    referenceIdIs: 'shiftId',
    writtenBy: 'EscrowService.holdShiftEscrow',
  },
  {
    id: 'refund',
    referenceType: 'REFUND',
    idempotencyKeyPattern: 'escrow_refund_<shiftId>',
    referenceIdIs: 'shiftId',
    writtenBy: 'EscrowService.releaseShiftRefund',
  },
  {
    id: 'settlement',
    referenceType: 'SHIFT_SETTLEMENT',
    idempotencyKeyPattern: 'shift_settlement_<bookingId>',
    referenceIdIs: 'bookingId',
    writtenBy: 'EscrowService.settleShiftBooking',
  },
  {
    id: 'payout',
    referenceType: 'UPI_PAYOUT',
    idempotencyKeyPattern: 'upi_payout_<payout idempotencyKey>',
    referenceIdIs: 'payoutId (UTR in description)',
    writtenBy: 'PayoutService.handlePayoutWebhook (TRANSFER_SUCCESS)',
  },
];

export interface BalanceSafetyFact {
  id: string;
  control: string;
  state: 'verified';
  evidence: string;
}

export const BALANCE_SAFETY_FACTS: readonly BalanceSafetyFact[] = [
  {
    id: 'single.writer',
    control: 'Single balance-writing path',
    state: 'verified',
    evidence:
      'The only ledgerAccount.update increments balancePaise by the net delta inside commitBalancedTransaction; accounts are otherwise created/upserted at 0n.',
  },
  {
    id: 'audit.readonly',
    control: 'Drift audit never writes',
    state: 'verified',
    evidence:
      'auditAccount only reads the account row and aggregates entries; it cannot correct, zero-out or otherwise alter a drifted balance.',
  },
  {
    id: 'no.fixup.route',
    control: 'No fix-up / adjustment endpoint',
    state: 'verified',
    evidence:
      'No route (admin or otherwise) adjusts a balance directly. Corrections, when introduced (CP-102), must be explicit balanced transactions with audit — never silent edits.',
  },
  {
    id: 'balanced.guards',
    control: 'Balanced-entry guards prevent new drift',
    state: 'verified',
    evidence:
      'commitBalancedTransaction rejects <2 entries, zero amounts and nonzero sums, locks accounts in deterministic order and replays idempotently — drift can only arise from out-of-band writes.',
  },
];

export type MissingMismatchState = 'covered' | 'untested' | ReconciliationReadinessState;

export interface MissingMismatchTest {
  id: string;
  scenario: string;
  state: MissingMismatchState;
  evidence: string;
}

export const MISSING_MISMATCH_TESTS: readonly MissingMismatchTest[] = [
  {
    id: 'drift.zero.escrow',
    scenario: 'Zero drift after escrow hold → settle',
    state: 'covered',
    evidence:
      'escrow-service.test.ts asserts audit.driftPaise === 0n on the employer wallet account.',
  },
  {
    id: 'drift.zero.concurrent',
    scenario: 'Zero drift under concurrent opposite transactions',
    state: 'covered',
    evidence:
      'ledger-service.test.ts asserts driftPaise === 0n for both wallet and escrow accounts after concurrent hold/refund.',
  },
  {
    id: 'duplicate.absorbed',
    scenario: 'Duplicate gateway events do not double-apply',
    state: 'covered',
    evidence:
      'payin.test.ts (3 duplicates credit once) and payout.test.ts (3 TRANSFER_SUCCESS + stale PROCESSING → single debit) cover the mismatch-absorption path via idempotency keys.',
  },
  {
    id: 'drift.nonzero',
    scenario: 'Nonzero drift is computed and surfaced',
    state: 'untested',
    evidence:
      'No test corrupts a cached balance or otherwise manufactures drift; the nonzero branch of auditAccount is never asserted.',
  },
  {
    id: 'missing.account',
    scenario: 'Missing account (LEDGER_ACCOUNT_NOT_FOUND)',
    state: 'untested',
    evidence:
      'auditAccount throws for unknown accountId, but no test asserts the error and no route maps it to a displayable missing-record state.',
  },
  {
    id: 'empty.account',
    scenario: 'Account with no entries sums to 0n',
    state: 'untested',
    evidence:
      'The ?? 0n fallback in auditAccount has no dedicated assertion (freshly created accounts are implicitly covered only).',
  },
  {
    id: 'display.missing',
    scenario: 'Missing/mismatched record display in admin UI',
    state: 'blocked',
    evidence:
      'No reconciliation endpoint exists, so there is no payload whose missing/mismatched states could be rendered or tested.',
  },
];

export interface ReconciliationTestStatus {
  id: string;
  label: string;
  state: 'pass' | ReconciliationReadinessState;
  evidence: string;
}

export const RECONCILIATION_TEST_STATUS: readonly ReconciliationTestStatus[] = [
  {
    id: 'admin.access',
    label: 'ADMIN page access',
    state: 'pass',
    evidence: 'Browser-verified with a server-confirmed ADMIN session.',
  },
  {
    id: 'denied.access',
    label: 'Unauthenticated / non-ADMIN denial',
    state: 'pass',
    evidence:
      'Browser-verified sign-in gate and session clearing; backend RBAC asserts 403 for non-ADMIN roles.',
  },
  {
    id: 'no.fabrication',
    label: 'No fabricated results or requests',
    state: 'pass',
    evidence:
      'No drift figure, matched/unmatched row or run state is rendered and no reconciliation request is sent.',
  },
  {
    id: 'no.alteration',
    label: 'Balances never altered from the frontend',
    state: 'pass',
    evidence:
      'The page renders no action control, and no route can write a balance; corrections stay explicit balanced transactions server-side.',
  },
  {
    id: 'results',
    label: 'Reconciliation result rendering',
    state: 'blocked',
    evidence: 'No reconciliation run/result read route exists.',
  },
  {
    id: 'unmatched',
    label: 'Unmatched-state rendering',
    state: 'blocked',
    evidence: 'Unmatched states are not persisted; only idempotency-key matching exists.',
  },
  {
    id: 'drift',
    label: 'Drift display (cached vs computed)',
    state: 'blocked',
    evidence: 'auditAccount is service-only; its BigInt fields are unreachable over HTTP.',
  },
  {
    id: 'missing',
    label: 'Missing/mismatched display tests',
    state: 'blocked',
    evidence:
      'Nonzero-drift and missing-account branches are untested, and there is no endpoint to display them from.',
  },
];

export const RECONCILIATION_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded reconciliation read endpoint exposing auditAccount results per account (cachedBalancePaise, computedEntriesSumPaise, driftPaise) serialized as string paise, with LEDGER_ACCOUNT_NOT_FOUND mapped to an explicit missing-record state.',
  'Decide and persist unmatched state explicitly (e.g. a reconciliation run/result record) or document that matching stays idempotency-key-only; never derive "unmatched" rows in the frontend from raw payloads.',
  'Keep the endpoint strictly read-only: no fix-up writes, no balance edits. Any future correction (CP-102) must be an explicit balanced transaction with reason and audit.',
  'Define the run model if scheduled reconciliation ships: run timestamp, scope, counts and stale thresholds — and expose them instead of implying liveness.',
  'Add backend tests manufacturing nonzero drift, missing accounts and empty accounts; assert the read route returns them distinctly, preserves BigInt precision and rejects non-ADMIN callers.',
  'Register the verified route in the permission registry, then render results with loading/error/empty/missing states and re-run the missing/mismatched display tests (Postgres + Redis; CI is authoritative).',
];
