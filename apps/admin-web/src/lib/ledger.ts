/**
 * Wallet and ledger explorer readiness (CP-100).
 *
 * CP-100 requires ledger entries, references and supported filters displayed
 * without mutating ledger entries from the frontend, with pagination and
 * amount-precision tests. No ADMIN ledger read route exists and no pagination
 * or filter contract is implemented anywhere, so this registry records the
 * verified blockers instead of inventing an explorer dataset.
 *
 * Verified evidence (code is authoritative):
 * - HTTP surface: `GET /api/v1/employer/wallet` (EMPLOYER-only, owner-scoped
 *   balances) and `POST /api/v1/wallet/topup` (EMPLOYER). No ledger list,
 *   entry, account or transaction route exists for any role; the only
 *   `/api/v1/admin/*` route is `GET /api/v1/admin/ping`.
 * - Doc mismatch (CP-91 pattern): `docs/FRONTEND_API_MAPPING.md` marks the
 *   top-up row `POST /api/v1/employer/wallet/topup` VERIFIED, but the
 *   registered path is `POST /api/v1/wallet/topup`. The wallet-balance row is
 *   correct.
 * - Pagination: **no route implements pagination** (no take/skip/cursor/limit
 *   in any non-test route file). The DB anticipates ordered reads
 *   (`@@index([accountId, createdAt(sort: Desc)])` on LedgerEntry) but that
 *   is an index, not an API contract — and there is no read route at all.
 * - Amount precision: `LedgerAccount.balancePaise` and
 *   `LedgerEntry.amountPaise` are BigInt. `LedgerService` arithmetic is all
 *   BigInt (balanced sum, no zero entries, ≥2 entries, deadlock-safe locking,
 *   idempotent replay via unique `idempotencyKey`). **But the only read path
 *   narrows:** `EscrowService.getEmployerBalances` returns
 *   `Number(wallet.balancePaise)` — lossy above Number.MAX_SAFE_INTEGER.
 *   Any future ledger DTO must serialize paise as strings and the frontend
 *   must format with BigInt/string arithmetic, never float division.
 * - No mutation surface: `commitBalancedTransaction` and `auditAccount` are
 *   service-layer only; no route exposes them and the admin api-client has no
 *   ledger method. The explorer must stay read-only by construction.
 * - Tests (CI, Postgres + Redis): ledger-service covers unbalanced, zero-entry,
 *   idempotency/double-debit, insufficient balance without partial writes and
 *   concurrent zero drift; escrow covers hold/settle/refund with zero drift
 *   and EMPLOYER RBAC. Pagination and BigInt-loss tests: **none exist** — there
 *   is no paginated or serialized ledger read to exercise.
 */

export type LedgerReadinessState = 'blocked';

export interface LedgerApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const LEDGER_API_FACTS: readonly LedgerApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it returns no ledger data.',
  },
  {
    id: 'wallet.read',
    route: 'GET /api/v1/employer/wallet',
    guard: "requireRole('EMPLOYER')",
    verifiedIn: 'server/api/src/routes/wallet.ts',
    note: 'Owner-scoped balances only (wallet + escrow). ADMIN cannot use it as an explorer feed.',
  },
  {
    id: 'wallet.topup',
    route: 'POST /api/v1/wallet/topup',
    guard: "requireRole('EMPLOYER') + Idempotency-Key (≥ 8 chars)",
    verifiedIn: 'server/api/src/routes/wallet.ts',
    note: 'Initiates a sandbox top-up order; persists no row and exposes no entries.',
  },
  {
    id: 'ledger.service',
    route: '— (service only, no HTTP route)',
    guard: 'Internal callers only (PayinService, PayoutService, EscrowService)',
    verifiedIn: 'packages/db/src/ledger-service.ts',
    note: 'commitBalancedTransaction writes balanced entries; auditAccount compares cached balance vs entries sum. Neither is reachable over HTTP.',
  },
];

export interface LedgerDocMismatch {
  id: string;
  claim: string;
  codeReality: string;
  state: 'mismatch' | 'correct';
}

export const LEDGER_DOC_MISMATCHES: readonly LedgerDocMismatch[] = [
  {
    id: 'topup.path',
    claim: 'FRONTEND_API_MAPPING: POST /api/v1/employer/wallet/topup — VERIFIED',
    codeReality:
      'The registered path is POST /api/v1/wallet/topup (no /employer segment). Same guard (EMPLOYER), different URL.',
    state: 'mismatch',
  },
  {
    id: 'wallet.read',
    claim: 'FRONTEND_API_MAPPING: GET /api/v1/employer/wallet — VERIFIED',
    codeReality: 'Matches code: EMPLOYER-only balance read in routes/wallet.ts.',
    state: 'correct',
  },
  {
    id: 'ledger.read',
    claim: 'FRONTEND_API_MAPPING: (no ledger entries/accounts/transactions row)',
    codeReality:
      'Correctly absent: no ledger read route exists for any role, and none is documented as shipped.',
    state: 'correct',
  },
];

export interface LedgerCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: LedgerReadinessState;
  reason: string;
}

export const LEDGER_CAPABILITIES: readonly LedgerCapability[] = [
  {
    id: 'entries.display',
    label: 'Ledger entries display',
    requestedBehaviour: 'Show entries with account, amount (paise), transaction and timestamps.',
    state: 'blocked',
    reason:
      'No ledger read route exists. Entries are written by LedgerService inside balanced transactions and are never returned over HTTP.',
  },
  {
    id: 'references.display',
    label: 'References',
    requestedBehaviour:
      'Show referenceType, referenceId, description and idempotency key per transaction.',
    state: 'blocked',
    reason:
      'Reference fields exist on LedgerTransaction (WALLET_TOPUP/SHIFT_ESCROW/SHIFT_SETTLEMENT/UPI_PAYOUT/REFUND) but no endpoint exposes them.',
  },
  {
    id: 'filters',
    label: 'Supported filters',
    requestedBehaviour: 'Filter by account, account type, reference type and date range.',
    state: 'blocked',
    reason:
      'No filter param is implemented on any route. The accountId+createdAt index hints at possible queries but is not an API contract.',
  },
  {
    id: 'pagination',
    label: 'Pagination',
    requestedBehaviour: 'Page through entries with a stable order and total/next-cursor contract.',
    state: 'blocked',
    reason:
      'No take/skip/cursor/limit exists in any non-test route file. There is no list endpoint to page, and no contract to test against.',
  },
  {
    id: 'precision.display',
    label: 'Amount precision',
    requestedBehaviour: 'Render paise amounts exactly, without float rounding.',
    state: 'blocked',
    reason:
      'Storage and service arithmetic are BigInt, but the only read (getEmployerBalances) narrows via Number(...) — lossy above 2^53-1. No string-paise DTO exists.',
  },
  {
    id: 'read.only',
    label: 'No frontend mutation',
    requestedBehaviour: 'Explorer never creates, edits or deletes ledger entries.',
    state: 'blocked',
    reason:
      'commitBalancedTransaction is service-only and no mutation route exists — satisfied by absence, but there is also no read surface to protect.',
  },
];

export interface LedgerAccountFact {
  id: string;
  accountType: string;
  owner: string;
  purpose: string;
}

export const LEDGER_ACCOUNT_MODEL: readonly LedgerAccountFact[] = [
  {
    id: 'employer.wallet',
    accountType: 'EMPLOYER_WALLET',
    owner: 'Employer (ownerId set)',
    purpose: 'Employer available balance; funded by pay-in settlement, debited for escrow holds.',
  },
  {
    id: 'escrow.hold',
    accountType: 'ESCROW_HOLD',
    owner: 'Employer (ownerId set)',
    purpose: 'Held shift escrow per employer; released on settle/refund.',
  },
  {
    id: 'worker.payable',
    accountType: 'WORKER_PAYABLE',
    owner: 'Worker (ownerId set)',
    purpose: 'Amounts payable to workers after settlement.',
  },
  {
    id: 'platform.revenue',
    accountType: 'PLATFORM_REVENUE',
    owner: 'Null owner (platform)',
    purpose: 'Platform fee income.',
  },
  {
    id: 'gst.payable',
    accountType: 'GST_PAYABLE',
    owner: 'Null owner (platform)',
    purpose: 'GST collected on platform fees/shifts.',
  },
  {
    id: 'bank.settlement',
    accountType: 'BANK_SETTLEMENT',
    owner: 'Null owner (platform)',
    purpose: 'Counter-account for pay-in settlement (negative delta on top-ups).',
  },
];

export interface LedgerReferenceFact {
  id: string;
  referenceType: string;
  writtenBy: string;
}

export const LEDGER_REFERENCE_MODEL: readonly LedgerReferenceFact[] = [
  {
    id: 'topup',
    referenceType: 'WALLET_TOPUP',
    writtenBy:
      'PayinService.settleVerifiedPayin (idempotencyKey payin_<gateway>_<paymentId>, referenceId = employerId)',
  },
  {
    id: 'escrow',
    referenceType: 'SHIFT_ESCROW',
    writtenBy: 'EscrowService.holdShiftEscrow (referenceId = shiftId)',
  },
  {
    id: 'settlement',
    referenceType: 'SHIFT_SETTLEMENT',
    writtenBy: 'EscrowService.settleShiftBooking',
  },
  {
    id: 'payout',
    referenceType: 'UPI_PAYOUT',
    writtenBy: 'PayoutService.handlePayoutWebhook',
  },
  {
    id: 'refund',
    referenceType: 'REFUND',
    writtenBy: 'EscrowService.releaseShiftRefund',
  },
];

export type PrecisionState = 'verified' | 'gap' | LedgerReadinessState;

export interface AmountPrecisionCheck {
  id: string;
  check: string;
  state: PrecisionState;
  evidence: string;
}

export const AMOUNT_PRECISION_CHECKS: readonly AmountPrecisionCheck[] = [
  {
    id: 'storage.bigint',
    check: 'Storage and service arithmetic are BigInt paise',
    state: 'verified',
    evidence:
      'balancePaise/amountPaise are BigInt columns; commitBalancedTransaction sums BigInt entries, rejects zero entries and requires sum === 0n.',
  },
  {
    id: 'balances.narrowing',
    check: 'Balance read preserves precision',
    state: 'gap',
    evidence:
      'EscrowService.getEmployerBalances converts with Number(wallet.balancePaise) — silently lossy for values above Number.MAX_SAFE_INTEGER. A ledger DTO must use string paise.',
  },
  {
    id: 'frontend.formatting',
    check: 'Frontend rendering cannot round amounts',
    state: 'blocked',
    evidence:
      'No ledger DTO exists to render. The future contract must keep paise as strings and format via BigInt/string splitting (e.g. dividing by 100n), never Number/parseFloat.',
  },
  {
    id: 'drift.audit',
    check: 'Cached balance vs entries-sum drift is auditable',
    state: 'verified',
    evidence:
      'LedgerService.auditAccount returns cachedBalancePaise, computedEntriesSumPaise and driftPaise (all BigInt) — but it is service-only with no HTTP route.',
  },
  {
    id: 'tests.precision',
    check: 'Precision regression tests (large values, narrowing)',
    state: 'blocked',
    evidence:
      'Ledger tests cover balance/idempotency/drift at small magnitudes; no test exercises >2^53 values or the Number(...) narrowing in getEmployerBalances.',
  },
];

export type PaginationAxis = 'supported' | 'index.only' | 'absent';

export interface PaginationFact {
  id: string;
  axis: string;
  state: PaginationAxis;
  evidence: string;
}

export const PAGINATION_FACTS: readonly PaginationFact[] = [
  {
    id: 'route.contract',
    axis: 'Route pagination contract (page/cursor + total)',
    state: 'absent',
    evidence:
      'No non-test route file contains take/skip/cursor/limit; there is no list endpoint to paginate.',
  },
  {
    id: 'db.index',
    axis: 'DB ordering support',
    state: 'index.only',
    evidence:
      'LedgerEntry has @@index([accountId, createdAt(sort: Desc)]) (idx_ledger_entries_account) — server-side ordering exists, but it is not an API contract.',
  },
  {
    id: 'filter.contract',
    axis: 'Filter contract (account/type/reference/date)',
    state: 'absent',
    evidence:
      'No query parameter is parsed for filtering on any route; employer wallet read takes no filters.',
  },
  {
    id: 'frontend.controls',
    axis: 'Frontend pagination/filter controls',
    state: 'absent',
    evidence:
      'Rendering controls without a contract would fabricate paging behaviour; the page therefore renders none.',
  },
];

export interface LedgerTestStatus {
  id: string;
  label: string;
  state: 'pass' | LedgerReadinessState;
  evidence: string;
}

export const LEDGER_TEST_STATUS: readonly LedgerTestStatus[] = [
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
    label: 'No fabricated entries, balances or requests',
    state: 'pass',
    evidence:
      'No ledger row, balance or reference is rendered and no ledger/wallet request is sent.',
  },
  {
    id: 'no.mutation',
    label: 'No frontend mutation surface',
    state: 'pass',
    evidence:
      'The page renders no form or action control, and no mutation route exists; commitBalancedTransaction stays server-internal.',
  },
  {
    id: 'entries',
    label: 'Entry/reference rendering',
    state: 'blocked',
    evidence: 'No ADMIN ledger read endpoint exists.',
  },
  {
    id: 'filters',
    label: 'Filter behaviour',
    state: 'blocked',
    evidence: 'No filter contract is implemented to exercise.',
  },
  {
    id: 'pagination',
    label: 'Pagination behaviour',
    state: 'blocked',
    evidence: 'No paginated endpoint exists; ordering index alone is not testable from the UI.',
  },
  {
    id: 'precision',
    label: 'Amount precision end-to-end',
    state: 'blocked',
    evidence:
      'BigInt storage is verified, but the sole balance read narrows via Number(...) and no string-paise DTO exists.',
  },
];

export const LEDGER_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded ledger read endpoint (accounts, transactions, entries) with an allow-listed DTO. Serialize all paise amounts as strings; never widen BigInt to Number.',
  'Define and implement the filter contract (accountId, accountType, referenceType, date range) and pagination contract (cursor or page+limit with documented stable order on createdAt) — the existing (accountId, createdAt) index supports posted-order reads but is not itself a contract.',
  'Fix EscrowService.getEmployerBalances precision (string paise instead of Number(...)) so balance reads cannot round, and add tests with values above Number.MAX_SAFE_INTEGER.',
  'Keep the explorer strictly read-only: no route may expose commitBalancedTransaction or an edit/delete path; assert 401/403 for non-ADMIN and mutation attempts in backend tests.',
  'Add backend tests for pagination (empty, first/next/last page, stable order), filters, reference rendering, idempotency-key privacy and drift (auditAccount) once a read route exists.',
  'Register the verified routes in the permission registry, then render the explorer with loading/error/empty states and re-run pagination and precision tests (Postgres + Redis; CI is authoritative).',
];
