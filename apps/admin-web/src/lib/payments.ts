/**
 * Payment operations overview readiness (CP-99).
 *
 * CP-99 requires payment records with provider references, no exposure of
 * secrets or full payment credentials, and status-consistency tests. No
 * ADMIN payment read route exists, so this registry records the verified
 * blockers, the exposure policy and the consistency-test evidence instead of
 * inventing a payment dataset.
 *
 * Verified evidence (code is authoritative):
 * - HTTP payment surface: `GET /api/v1/employer/wallet` and `POST
 *   /api/v1/wallet/topup` (both EMPLOYER-only, routes/wallet.ts), plus four
 *   HMAC-verified webhook endpoints (routes/webhooks.ts): cashfree/razorpay
 *   pay-in and cashfree payout, each rejecting forged signatures with 401
 *   `WEBHOOK_SIGNATURE_INVALID`. The only `/api/v1/admin/*` route is
 *   `GET /api/v1/admin/ping`, which returns no payment data.
 * - Doc mismatches (CP-91 pattern): `docs/FRONTEND_API_MAPPING.md` marks
 *   `POST /api/v1/employer/wallet/topup` VERIFIED but the registered path is
 *   `POST /api/v1/wallet/topup`; it marks `POST
 *   /api/v1/worker/payouts/withdraw` VERIFIED but **no such route exists**.
 *   `GET /api/v1/worker/payouts` is correctly `MISSING_BACKEND_API`, and
 *   `GET /api/v1/employer/wallet` VERIFIED matches code.
 * - Payout records: `enqueuePayout` has **no production caller** — only
 *   `payout.test.ts` invokes it. No withdraw route and no settlement trigger
 *   exists, so no live flow creates a Payout row; only webhook handlers can
 *   update one. `initiateTopup` persists nothing: the sandbox adapter returns
 *   a synthetic order (orderId, virtualAccountNumber, upiQrUri) with no
 *   pay-in/orders table.
 * - Payment rows that do exist after settlement are ledger transactions:
 *   `LedgerTransaction` with `idempotencyKey payin_<gateway>_<gatewayPaymentId>`,
 *   `referenceType WALLET_TOPUP` and paired `LedgerEntry` rows committed by
 *   `LedgerService.commitBalancedTransaction` (sum must be 0, no zero entries,
 *   unique idempotency key, optional non-negative balance enforcement).
 * - PayoutStatus: PENDING (enqueue) → PROCESSING → SUCCESS (with utrNumber) /
 *   FAILED (failureReason, retryCount++) / REVERSED (failureReason), all
 *   written only by webhook handling. No writer sets FAILED or REVERSED in
 *   tests.
 * - Secrets: `CASHFREE_WEBHOOK_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, JWT keys
 *   and `MSG91_AUTH_KEY` are env-only (config/env.ts) and never appear in any
 *   DTO; webhook verification uses timing-safe HMAC comparison.
 * - Status-consistency tests (all green in CI, DB/Redis required):
 *   pay-in forged signature 401, 3 concurrent duplicate pay-in webhooks credit
 *   exactly once; payout forged signature 401, 3 concurrent TRANSFER_SUCCESS
 *   webhooks plus a stale PROCESSING event produce a single ledger debit with
 *   UTR recorded; ledger-service rejects unbalanced/zero-entry transactions,
 *   prevents double-debiting, blocks insufficient balance without partial
 *   writes and keeps zero drift under concurrency; escrow hold/settle/refund
 *   with EMPLOYER RBAC.
 */

export type PaymentReadinessState = 'blocked';

export interface PaymentApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const PAYMENT_API_FACTS: readonly PaymentApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it returns no payment data.',
  },
  {
    id: 'wallet.read',
    route: 'GET /api/v1/employer/wallet',
    guard: "requireRole('EMPLOYER')",
    verifiedIn: 'server/api/src/routes/wallet.ts',
    note: 'Owner-scoped escrow balances only; ADMIN cannot use it as an operations feed.',
  },
  {
    id: 'wallet.topup',
    route: 'POST /api/v1/wallet/topup',
    guard: "requireRole('EMPLOYER') + Idempotency-Key (≥ 8 chars)",
    verifiedIn: 'server/api/src/routes/wallet.ts',
    note: 'Returns a sandbox order (orderId, virtualAccountNumber, upiQrUri) and persists no row.',
  },
  {
    id: 'webhook.payin.cashfree',
    route: 'POST /api/v1/webhooks/cashfree/payin',
    guard: 'HMAC-SHA256 x-webhook-signature (timing-safe), 401 on mismatch',
    verifiedIn: 'server/api/src/routes/webhooks.ts',
    note: 'Settles a verified pay-in as a balanced ledger transaction; idempotent by gateway payment ID.',
  },
  {
    id: 'webhook.payin.razorpay',
    route: 'POST /api/v1/webhooks/razorpay/payin',
    guard: 'HMAC-SHA256 x-webhook-signature (timing-safe), 401 on mismatch',
    verifiedIn: 'server/api/src/routes/webhooks.ts',
    note: 'Same settlement path with the Razorpay webhook secret.',
  },
  {
    id: 'webhook.payout.cashfree',
    route: 'POST /api/v1/webhooks/cashfree/payout',
    guard: 'HMAC-SHA256 x-webhook-signature (timing-safe), 401 on mismatch',
    verifiedIn: 'server/api/src/routes/webhooks.ts',
    note: 'Advances Payout status (PROCESSING/SUCCESS/FAILED/REVERSED); no enqueue route exists.',
  },
];

export interface PaymentDocMismatch {
  id: string;
  claim: string;
  codeReality: string;
  state: 'mismatch' | 'correct';
}

export const PAYMENT_DOC_MISMATCHES: readonly PaymentDocMismatch[] = [
  {
    id: 'topup.path',
    claim: 'FRONTEND_API_MAPPING: POST /api/v1/employer/wallet/topup — VERIFIED',
    codeReality:
      'The registered path is POST /api/v1/wallet/topup (no /employer segment). Same guard (EMPLOYER), different URL.',
    state: 'mismatch',
  },
  {
    id: 'withdraw',
    claim: 'FRONTEND_API_MAPPING: POST /api/v1/worker/payouts/withdraw — VERIFIED',
    codeReality:
      'No worker payout withdraw route is registered anywhere; enqueuePayout has no production caller.',
    state: 'mismatch',
  },
  {
    id: 'payout.list',
    claim: 'FRONTEND_API_MAPPING: GET /api/v1/worker/payouts — MISSING_BACKEND_API',
    codeReality: 'Correctly marked missing; no payout history route exists for any role.',
    state: 'correct',
  },
  {
    id: 'wallet.read',
    claim: 'FRONTEND_API_MAPPING: GET /api/v1/employer/wallet — VERIFIED',
    codeReality: 'Matches code: EMPLOYER-only balance read in routes/wallet.ts.',
    state: 'correct',
  },
];

export interface PaymentCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: PaymentReadinessState;
  reason: string;
}

export const PAYMENT_CAPABILITIES: readonly PaymentCapability[] = [
  {
    id: 'records.list',
    label: 'Payment records list',
    requestedBehaviour: 'Show pay-in and payout records with amounts, states and timestamps.',
    state: 'blocked',
    reason:
      'No ADMIN payment read route exists. Pay-ins persist only as ledger transactions after settlement; top-up orders are never stored.',
  },
  {
    id: 'provider.refs',
    label: 'Provider references',
    requestedBehaviour: 'Show gateway order/payment/transfer IDs and UTR numbers for support.',
    state: 'blocked',
    reason:
      'orderId is synthetic and unpersisted; gatewayPaymentId lives in ledger descriptions and gatewayTransferId/utrNumber on Payout rows — none reachable without a read route.',
  },
  {
    id: 'payout.records',
    label: 'Payout records',
    requestedBehaviour: 'Show worker payout queue and outcomes.',
    state: 'blocked',
    reason:
      'enqueuePayout has no production caller (test-only) and no withdraw route exists, so live flows never create payout rows.',
  },
  {
    id: 'status.consistency.display',
    label: 'Status consistency display',
    requestedBehaviour: 'Render payout/pay-in states that match backend transitions.',
    state: 'blocked',
    reason:
      'Transition logic and tests exist, but no endpoint returns a status to display; showing states would fabricate records.',
  },
  {
    id: 'freshness',
    label: 'Data freshness',
    requestedBehaviour: 'Show fetched-at context for payment records.',
    state: 'blocked',
    reason: 'No payment payload exists to stamp; a freshness badge would fabricate liveness.',
  },
];

export type ReferenceExposure = 'display' | 'mask' | 'internal' | 'never';

export interface ProviderReferencePolicy {
  id: string;
  field: string;
  exposure: ReferenceExposure;
  rationale: string;
}

export const PROVIDER_REFERENCE_POLICY: readonly ProviderReferencePolicy[] = [
  {
    id: 'gateway.refs',
    field: 'orderId, gatewayPaymentId, gatewayTransferId, utrNumber',
    exposure: 'display',
    rationale:
      'Provider references for support and reconciliation. Show alongside gateway name and status; they are identifiers, not credentials.',
  },
  {
    id: 'status.failure',
    field: 'PayoutStatus, failureReason, retryCount, gatewayProvider',
    exposure: 'display',
    rationale: 'Operational state written by webhook handling; safe to display verbatim.',
  },
  {
    id: 'amounts',
    field: 'amountPaise, balancePaise (BigInt)',
    exposure: 'display',
    rationale:
      'Display in paise-converted decimal with explicit currency; never float-divide BigInt values.',
  },
  {
    id: 'upi.vpa',
    field: 'Payout.upiVpa',
    exposure: 'mask',
    rationale:
      'Worker bank-adjacent credential. Mask in lists (e.g. first 2 + last 2 chars) and reveal only in a purpose-scoped detail view with audit.',
  },
  {
    id: 'payer.instruments',
    field: 'virtualAccountNumber, upiQrUri (top-up response)',
    exposure: 'mask',
    rationale:
      'Payer-facing instruments returned only to the owning EMPLOYER at initiation; exclude from any admin overview.',
  },
  {
    id: 'idempotency',
    field: 'idempotencyKey (Payout, LedgerTransaction)',
    exposure: 'internal',
    rationale:
      'Deduplication keys used server-side; not secrets but not needed in UI. Show only in engineering diagnostics.',
  },
  {
    id: 'secrets',
    field: 'CASHFREE_WEBHOOK_SECRET, RAZORPAY_WEBHOOK_SECRET, JWT keys, MSG91_AUTH_KEY',
    exposure: 'never',
    rationale:
      'Env-only (config/env.ts), consumed by timing-safe HMAC verification. Never serialized into any response; render nothing here.',
  },
];

export interface PayoutStatusFact {
  id: string;
  status: string;
  writtenBy: string;
  fields: string;
  testState: 'covered' | 'untested';
}

export const PAYOUT_STATUS_MODEL: readonly PayoutStatusFact[] = [
  {
    id: 'pending',
    status: 'PENDING',
    writtenBy: 'PayoutService.enqueuePayout (default on create)',
    fields: '—',
    testState: 'covered',
  },
  {
    id: 'processing',
    status: 'PROCESSING',
    writtenBy: 'PayoutService.handlePayoutWebhook',
    fields: '—',
    testState: 'untested',
  },
  {
    id: 'success',
    status: 'SUCCESS',
    writtenBy: 'PayoutService.handlePayoutWebhook (TRANSFER_SUCCESS)',
    fields: 'utrNumber recorded',
    testState: 'covered',
  },
  {
    id: 'failed',
    status: 'FAILED',
    writtenBy: 'PayoutService.handlePayoutWebhook',
    fields: 'failureReason, retryCount incremented',
    testState: 'untested',
  },
  {
    id: 'reversed',
    status: 'REVERSED',
    writtenBy: 'PayoutService.handlePayoutWebhook',
    fields: 'failureReason',
    testState: 'untested',
  },
];

export type ConsistencyTestState = 'covered' | 'untested' | PaymentReadinessState;

export interface StatusConsistencyTest {
  id: string;
  scenario: string;
  state: ConsistencyTestState;
  evidence: string;
}

export const STATUS_CONSISTENCY_TESTS: readonly StatusConsistencyTest[] = [
  {
    id: 'payin.forged',
    scenario: 'Forged pay-in webhook signature',
    state: 'covered',
    evidence: 'payin.test.ts asserts 401 WEBHOOK_SIGNATURE_INVALID for an invalid signature.',
  },
  {
    id: 'payin.duplicate',
    scenario: '3 concurrent duplicate pay-in webhooks',
    state: 'covered',
    evidence: 'payin.test.ts asserts EMPLOYER_WALLET is credited exactly once (idempotency key).',
  },
  {
    id: 'payout.forged',
    scenario: 'Forged payout webhook signature',
    state: 'covered',
    evidence: 'payout.test.ts asserts 401 for a bad signature.',
  },
  {
    id: 'payout.concurrent',
    scenario: '3 concurrent TRANSFER_SUCCESS webhooks + stale PROCESSING after success',
    state: 'covered',
    evidence:
      'payout.test.ts asserts a single ledger debit, status SUCCESS and utrNumber UTR9988776655; the stale event is ignored.',
  },
  {
    id: 'ledger.invariants',
    scenario: 'Ledger balance, zero-entry, idempotency and non-negative guards',
    state: 'covered',
    evidence:
      'ledger-service.test.ts covers UNBALANCED_LEDGER_TRANSACTION, ZERO_AMOUNT_ENTRY, double-debit prevention, INSUFFICIENT_WALLET_BALANCE without partial writes and concurrent zero drift.',
  },
  {
    id: 'escrow.cycle',
    scenario: 'Escrow hold → settle → refund with RBAC',
    state: 'covered',
    evidence:
      'escrow-service.test.ts covers full settlement, pro-rata with remainder, cancel refund, 402 on insufficient wallet and EMPLOYER RBAC on the wallet read.',
  },
  {
    id: 'payout.failed.reversed',
    scenario: 'FAILED and REVERSED webhook transitions',
    state: 'untested',
    evidence:
      'Both writers exist in payout-service.ts (failureReason + retryCount++) but no test drives them or asserts retry semantics.',
  },
  {
    id: 'payout.processing',
    scenario: 'PENDING → PROCESSING transition',
    state: 'untested',
    evidence: 'No test asserts the forward transition in isolation (only the stale-event guard).',
  },
  {
    id: 'admin.display',
    scenario: 'ADMIN display of payment records and statuses',
    state: 'blocked',
    evidence: 'No payment read endpoint exists to render or assert consistency against.',
  },
  {
    id: 'secrets.lease',
    scenario: 'No secret or credential leaks into responses',
    state: 'blocked',
    evidence:
      'Secrets are env-only and no DTO contains them, but there is no admin payment payload to scan end-to-end.',
  },
];

export const PAYMENT_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded payment read endpoint (pay-ins, payouts, ledger references) with an allow-listed DTO: provider references, statuses, paise amounts and server timestamps.',
  'Apply the exposure policy: display gateway references and statuses, mask upiVpa and payer instruments, keep webhook/JWT/OTP secrets and idempotency keys out of responses entirely.',
  'Decide the payout lifecycle entry point: register the worker withdraw route (or remove the VERIFIED doc row) so enqueuePayout has a production caller, and correct the top-up path row in docs/FRONTEND_API_MAPPING.md.',
  'Persist pay-in orders if order-level history is required; today only settled ledger transactions exist, which the overview must state honestly.',
  'Add backend tests for FAILED/REVERSED/PENDING→PROCESSING transitions, ADMIN 401/403 on the new route, empty lists, DTO secret scanning and status/amount consistency between payout and ledger rows.',
  'Register the verified routes in the permission registry, then render the overview with loading/error/empty states and re-run the consistency suite (Postgres + Redis; CI is authoritative).',
];

export interface PaymentTestStatus {
  id: string;
  label: string;
  state: 'pass' | PaymentReadinessState;
  evidence: string;
}

export const PAYMENT_TEST_STATUS: readonly PaymentTestStatus[] = [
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
    label: 'No fabricated records, references or requests',
    state: 'pass',
    evidence:
      'No payment row, gateway ID or status badge from data is rendered and no payment request is sent.',
  },
  {
    id: 'no.secrets',
    label: 'No secrets or full credentials rendered',
    state: 'pass',
    evidence:
      'The page renders only policy text; webhook/JWT/OTP secrets, VPA values and payer instruments never appear in the DOM.',
  },
  {
    id: 'records',
    label: 'Payment record rendering',
    state: 'blocked',
    evidence: 'No ADMIN payment read endpoint exists.',
  },
  {
    id: 'provider.refs',
    label: 'Provider reference rendering',
    state: 'blocked',
    evidence: 'Gateway IDs and UTR exist only on unreachable rows.',
  },
  {
    id: 'status.consistency',
    label: 'Status consistency end-to-end',
    state: 'blocked',
    evidence:
      'Service-level tests pass (CI), but no API surface exists to assert display consistency against.',
  },
  {
    id: 'freshness',
    label: 'Freshness/stale behaviour',
    state: 'blocked',
    evidence: 'No timestamped payment payload exists to poll or age.',
  },
];
