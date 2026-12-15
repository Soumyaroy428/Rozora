/**
 * Refund and adjustment actions readiness (CP-102).
 *
 * CP-102 requires only explicit backend actions and permissions, confirmation
 * plus reason, an immutable audit result, and idempotency/failure tests. No
 * ADMIN refund or adjustment action exists, so this registry records the
 * verified mechanics, gaps and required safeguards instead of rendering
 * money-moving controls.
 *
 * Verified evidence (code is authoritative):
 * - No refund or adjustment route is registered for ADMIN. The only
 *   `/api/v1/admin/*` route is `GET /api/v1/admin/ping`. The word "adjust"
 *   appears nowhere in server/packages source; `ReferenceType` has no
 *   ADJUSTMENT value (WALLET_TOPUP/SHIFT_ESCROW/SHIFT_SETTLEMENT/UPI_PAYOUT/
 *   REFUND) and there is no adjustment model.
 * - The sole refund trigger is employer shift cancellation:
 *   `POST /api/v1/shifts/:shiftId/cancel` (EMPLOYER-only, params only — no
 *   body, no reason, no confirmation). `ShiftService.cancelShift` guards
 *   404 SHIFT_NOT_FOUND / 403 owner / 409 SHIFT_NOT_CANCELLABLE (OPEN/FILLED
 *   only), computes `(totalWage + platformFee + gst) * slotsTotal`, calls
 *   `EscrowService.releaseShiftRefund`, then updates the shift to CANCELLED
 *   in a separate write.
 * - `releaseShiftRefund` commits a balanced REFUND transaction
 *   (`escrow_refund_<shiftId>`, escrow → wallet, escrow leg
 *   `requireNonNegativeBalance`). Idempotent replay via the unique key makes
 *   a retry after a post-commit failure safe (no double refund), but no test
 *   asserts refund-specific replay. Failure mapping is asymmetric: the hold
 *   path maps INSUFFICIENT_WALLET_BALANCE to 402; the refund path does not,
 *   so an unmapped `LedgerError` falls through the global handler to
 *   500 INTERNAL_SERVER_ERROR.
 * - Money actions write no audit: `adminAuditLog.create` exists only in
 *   AttendanceService (BOOKING_COMPLETED, DISPUTE_OPENED, DISPUTE_RESOLVED).
 *   Refunds, settlements, pay-ins and payouts persist no audit row, and no
 *   audit-read route exists (GAP-02) — an "immutable audit result" cannot be
 *   shown today.
 * - Payout reversal is status-only: `TRANSFER_REVERSED` sets
 *   `Payout.status = REVERSED` with a failureReason and writes **no**
 *   compensating ledger entry. Arriving after SUCCESS it would leave the
 *   UPI_PAYOUT debit in place; arriving before SUCCESS, a later SUCCESS
 *   still commits. Both orderings are code-evident and untested.
 * - Tests (CI, Postgres + Redis): escrow hold→refund restores the wallet
 *   balance; hold insufficient balance asserts 402; shifts.test.ts covers
 *   cancel-with-refund happy path; generic ledger idempotent replay is
 *   covered in ledger-service.test.ts. Untested: refund replay on the refund
 *   key, refund insufficient-escrow failure (500 leak), double-cancel 409,
 *   REVERSED corrections, and any adjustment behaviour (none exists).
 */

export type RefundReadinessState = 'blocked';

export interface RefundApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const REFUND_API_FACTS: readonly RefundApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it moves no money and returns no refund data.',
  },
  {
    id: 'shift.cancel',
    route: 'POST /api/v1/shifts/:shiftId/cancel',
    guard: "requireRole('EMPLOYER') (owner-checked in service)",
    verifiedIn: 'server/api/src/routes/shifts.ts',
    note: 'The sole refund trigger. Params only — no body, reason or confirmation. ADMIN cannot call it.',
  },
  {
    id: 'escrow.refund',
    route: '— (service only, no HTTP route)',
    guard: 'Internal caller: ShiftService.cancelShift',
    verifiedIn: 'server/api/src/services/escrow-service.ts',
    note: 'releaseShiftRefund commits REFUND escrow→wallet under escrow_refund_<shiftId>. No ADMIN refund action exists.',
  },
  {
    id: 'payout.reversed',
    route: 'POST /api/v1/webhooks/cashfree/payout (TRANSFER_REVERSED)',
    guard: 'HMAC-SHA256 signature, 401 on mismatch',
    verifiedIn: 'server/api/src/routes/webhooks.ts',
    note: 'Sets Payout status REVERSED with failureReason only — no compensating ledger entry is written.',
  },
  {
    id: 'adjustment',
    route: '— (does not exist)',
    guard: '—',
    verifiedIn: 'packages/db/prisma/schema.prisma',
    note: 'No adjustment route, service, model or ReferenceType value. Manual corrections have no sanctioned path.',
  },
];

export interface RefundCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: RefundReadinessState;
  reason: string;
}

export const REFUND_CAPABILITIES: readonly RefundCapability[] = [
  {
    id: 'admin.refund',
    label: 'ADMIN refund action',
    requestedBehaviour:
      'Release escrow to an employer wallet (or equivalent) as an explicit admin action.',
    state: 'blocked',
    reason:
      'No ADMIN refund route exists. The employer cancel route is owner-scoped and cannot be reused by ADMIN.',
  },
  {
    id: 'adjustment.action',
    label: 'Adjustment action',
    requestedBehaviour: 'Correct a balance/drift via an explicit, balanced adjustment transaction.',
    state: 'blocked',
    reason:
      'The adjustment concept does not exist: no route, service, model or ReferenceType. Payout REVERSED writes no ledger correction.',
  },
  {
    id: 'confirmation.reason',
    label: 'Confirmation + reason',
    requestedBehaviour:
      'Require an explicit confirmation step and a recorded reason before money moves.',
    state: 'blocked',
    reason:
      'cancelShift takes (employerId, shiftId) only — no reason field, no confirmation token, nothing persisted to show afterwards except the ledger description.',
  },
  {
    id: 'audit.result',
    label: 'Immutable audit result',
    requestedBehaviour: 'Persist and display who did what, why, amount and idempotency outcome.',
    state: 'blocked',
    reason:
      'Money services write no AdminAuditLog row (only attendance disputes do), and no audit-read route exists (GAP-02).',
  },
  {
    id: 'result.visibility',
    label: 'Action result visibility',
    requestedBehaviour: 'Show transactionId, idempotentReplay flag and resulting balances/states.',
    state: 'blocked',
    reason:
      'releaseShiftRefund returns { transactionId, idempotentReplay } internally, but no endpoint surfaces it. The EMPLOYER wallet read is owner-scoped and lossy (Number paise).',
  },
];

export interface RefundMechanic {
  id: string;
  step: string;
  detail: string;
  evidence: string;
}

export const REFUND_MECHANICS: readonly RefundMechanic[] = [
  {
    id: 'trigger.guards',
    step: 'Trigger + guards',
    detail:
      'Employer cancel: 404 SHIFT_NOT_FOUND, 403 non-owner, 409 SHIFT_NOT_CANCELLABLE unless OPEN/FILLED.',
    evidence:
      'ShiftService.cancelShift checks store.employerId and status before any money movement.',
  },
  {
    id: 'amount',
    step: 'Amount',
    detail:
      '(totalWagePaise + platformFeePaise + gstPaise) × slotsTotal — the full hold, recomputed from the shift row.',
    evidence:
      'BigInt arithmetic in cancelShift; no client-supplied amount or partial refund parameter.',
  },
  {
    id: 'ledger.entry',
    step: 'Ledger entry',
    detail:
      'REFUND transaction: escrow −refund (requireNonNegativeBalance) → wallet +refund, description "Escrow refund for shift <id>".',
    evidence:
      'EscrowService.releaseShiftRefund via commitBalancedTransaction; balanced-sum enforced.',
  },
  {
    id: 'idempotency',
    step: 'Idempotency',
    detail:
      'Key escrow_refund_<shiftId> (unique). A retry replays the original transactionId with idempotentReplay=true.',
    evidence:
      'LedgerService unique-key replay incl. P2002 race handling; refund-specific replay is untested.',
  },
  {
    id: 'followup.write',
    step: 'Post-refund write',
    detail:
      'Shift status → CANCELLED in a separate update after the ledger commit; a failure in between is healed by retry (replay, then update).',
    evidence:
      'Sequential awaits in cancelShift, not one transaction — safe only because of the idempotency key.',
  },
  {
    id: 'failure.mapping',
    step: 'Failure mapping',
    detail:
      'Insufficient escrow on refund throws LedgerError INSUFFICIENT_WALLET_BALANCE unmapped → 500 INTERNAL_SERVER_ERROR via the global handler (message exposed outside production).',
    evidence:
      'holdShiftEscrow maps the same code to 402 AppError; releaseShiftRefund has no try/catch mapping.',
  },
];

export interface AdjustmentGap {
  id: string;
  area: string;
  currentState: string;
  required: string;
}

export const ADJUSTMENT_GAPS: readonly AdjustmentGap[] = [
  {
    id: 'concept',
    area: 'Adjustment primitive',
    currentState:
      'No route, service, model or ReferenceType value for adjustments anywhere in the codebase.',
    required:
      'An explicit ADJUSTMENT_REFERENCE (or equivalent) balanced-transaction flow with its own idempotency-key namespace.',
  },
  {
    id: 'payout.reversal',
    area: 'Payout REVERSED correction',
    currentState:
      'TRANSFER_REVERSED flips Payout status only; a prior UPI_PAYOUT debit (WORKER_PAYABLE → BANK_SETTLEMENT) is never reversed in the ledger.',
    required:
      'A compensating balanced entry on reversal (and ordering guards vs SUCCESS), tested for both arrival orders.',
  },
  {
    id: 'drift.correction',
    area: 'Drift correction (CP-101)',
    currentState:
      'auditAccount reports drift but nothing can correct it except out-of-band DB edits.',
    required:
      'Corrections only via the new adjustment flow with reason + audit — never direct balance edits (CP-101 safety rule).',
  },
  {
    id: 'partial.refund',
    area: 'Partial / admin refunds',
    currentState:
      'Refund amounts are always the full recomputed hold from employer cancel; no partial or admin-initiated refund exists.',
    required:
      'Client-supplied amount validation (≤ held escrow, > 0) with the same balanced/idempotent commit path.',
  },
];

export interface RefundSafeguard {
  id: string;
  control: string;
  requirement: string;
  currentState: string;
  state: RefundReadinessState;
}

export const REFUND_SAFEGUARDS: readonly RefundSafeguard[] = [
  {
    id: 'explicit.route',
    control: 'Explicit ADMIN route + permission',
    requirement:
      'A dedicated ADMIN-guarded endpoint (not the employer cancel route) registered in the permission registry.',
    currentState:
      'No ADMIN refund/adjustment route; refunds only occur as an employer-cancel side effect.',
    state: 'blocked',
  },
  {
    id: 'confirmation',
    control: 'Confirmation step',
    requirement:
      'Two-step flow: preview (amount, accounts, idempotency key) then confirm; accidental submits cannot move money.',
    currentState:
      'Cancel takes params only and executes immediately; no preview/confirm contract exists.',
    state: 'blocked',
  },
  {
    id: 'reason',
    control: 'Mandatory reason',
    requirement: 'Non-empty reason persisted with the action and shown in the result.',
    currentState:
      'No reason parameter anywhere in the refund path; ledger description is a fixed template string.',
    state: 'blocked',
  },
  {
    id: 'audit',
    control: 'Immutable audit result',
    requirement:
      'AdminAuditLog row in the same transaction: actor ADMIN_USER, action, target, metadata (amount, reason, keys, replay flag).',
    currentState:
      'Money services write no audit rows; audit-read route absent (GAP-02) so even attendance rows are unreadable.',
    state: 'blocked',
  },
  {
    id: 'idempotency.contract',
    control: 'Idempotency contract',
    requirement:
      'Client-supplied idempotency key (or documented server key) with replay returning the original result, conflicts rejected.',
    currentState:
      'Server-derived escrow_refund_<shiftId> key replays safely server-side, but there is no client contract or refund-specific test.',
    state: 'blocked',
  },
  {
    id: 'failure.mapping',
    control: 'Failure-state mapping',
    requirement:
      'Insufficient-escrow and guard failures map to stable 4xx codes; no 500s or message leaks.',
    currentState:
      'Refund insufficient-escrow surfaces as 500 INTERNAL_SERVER_ERROR (unmapped LedgerError); hold path correctly maps 402.',
    state: 'blocked',
  },
];

export type RefundTestState = 'covered' | 'untested' | RefundReadinessState;

export interface RefundTestCheck {
  id: string;
  scenario: string;
  state: RefundTestState;
  evidence: string;
}

export const REFUND_TEST_CHECKS: readonly RefundTestCheck[] = [
  {
    id: 'refund.restores',
    scenario: 'Hold → refund restores employer wallet balance',
    state: 'covered',
    evidence:
      'escrow-service.test.ts: releaseShiftRefund returns the wallet to its pre-hold balance.',
  },
  {
    id: 'cancel.refund.http',
    scenario: 'Employer cancel refunds escrow over HTTP',
    state: 'covered',
    evidence:
      'shifts.test.ts publishes (47,080 paise hold), edits and cancels the shift asserting the refund.',
  },
  {
    id: 'hold.insufficient',
    scenario: 'Insufficient wallet on hold → 402',
    state: 'covered',
    evidence:
      'escrow-service.test.ts asserts statusCode 402 INSUFFICIENT_WALLET_BALANCE on holdShiftEscrow.',
  },
  {
    id: 'ledger.replay.generic',
    scenario: 'Ledger idempotent replay (generic)',
    state: 'covered',
    evidence:
      'ledger-service.test.ts asserts duplicate idempotencyKey replays without double-debiting.',
  },
  {
    id: 'refund.replay',
    scenario: 'Double refund on same shift replays, never doubles',
    state: 'untested',
    evidence:
      'releaseShiftRefund is called once in tests; no assertion on idempotentReplay for the refund key.',
  },
  {
    id: 'refund.insufficient',
    scenario: 'Refund exceeding held escrow fails cleanly',
    state: 'untested',
    evidence:
      'No test drives the refund insufficient-escrow branch; over HTTP it would surface as unmapped 500 today.',
  },
  {
    id: 'double.cancel',
    scenario: 'Second cancel → 409 SHIFT_NOT_CANCELLABLE',
    state: 'untested',
    evidence:
      'CP-96 already recorded the cancel guard as code-present but untested (route and service level).',
  },
  {
    id: 'reversed.correction',
    scenario: 'Payout REVERSED writes compensating ledger entry',
    state: 'untested',
    evidence:
      'No test drives TRANSFER_FAILED/TRANSFER_REVERSED (CP-99); the handler writes status only.',
  },
  {
    id: 'admin.permissions',
    scenario: 'ADMIN refund/adjust 401/403 + confirmation/reason enforcement',
    state: 'blocked',
    evidence: 'No ADMIN action route exists to guard, confirm or reason-check.',
  },
  {
    id: 'audit.contents',
    scenario: 'Immutable audit result contents',
    state: 'blocked',
    evidence: 'Money actions write no audit rows and no audit-read route exists (GAP-02).',
  },
];

export interface RefundTestStatus {
  id: string;
  label: string;
  state: 'pass' | RefundReadinessState;
  evidence: string;
}

export const REFUND_TEST_STATUS: readonly RefundTestStatus[] = [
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
    label: 'No fabricated actions, amounts or requests',
    state: 'pass',
    evidence:
      'No refund/adjustment control, amount or result is rendered and no money-moving request is sent.',
  },
  {
    id: 'no.mutation.controls',
    label: 'No confirmation-bypassing controls',
    state: 'pass',
    evidence:
      'The page renders no form or button; there is no way to trigger a refund or adjustment from the UI.',
  },
  {
    id: 'execute.refund',
    label: 'ADMIN refund execution',
    state: 'blocked',
    evidence: 'No ADMIN refund route exists; employer cancel is owner-scoped.',
  },
  {
    id: 'execute.adjustment',
    label: 'Adjustment execution',
    state: 'blocked',
    evidence: 'The adjustment concept does not exist in routes, services, models or ReferenceType.',
  },
  {
    id: 'confirmation.reason',
    label: 'Confirmation + reason enforcement',
    state: 'blocked',
    evidence: 'No action endpoint exists to require either; cancelShift accepts no reason.',
  },
  {
    id: 'audit.result',
    label: 'Immutable audit result display',
    state: 'blocked',
    evidence: 'Money actions write no audit rows; no audit-read route exists (GAP-02).',
  },
  {
    id: 'idempotency.failure',
    label: 'Idempotency + failure-state display',
    state: 'blocked',
    evidence:
      'Server-side replay exists but refund-specific and failure-mapping tests are absent; no result is surfaced.',
  },
];

export const REFUND_UNBLOCK_STEPS: readonly string[] = [
  'Add explicit ADMIN-guarded refund and adjustment endpoints (separate from employer cancel) with role guards, registered in the permission registry.',
  'Require a two-step confirmation (preview → confirm) and a mandatory persisted reason on every money-moving action; validate amounts as positive BigInt paise within held escrow/balance.',
  'Write the AdminAuditLog row in the same transaction as the ledger commit (actor, action, target, amount, reason, idempotency key, replay flag) and add the audit-read route (GAP-02, CP-104).',
  'Define the client idempotency contract (key header or documented server keys) and map LedgerError failures to stable 4xx codes — fix the refund path 500 leak to match the hold path 402.',
  'Implement payout-reversal compensation: TRANSFER_REVERSED writes a balanced reversal entry with ordering guards against SUCCESS, tested in both arrival orders.',
  'Add backend tests: refund replay (no double refund), refund insufficient-escrow failure, double-cancel 409, 401/403 on admin actions, missing reason/confirmation rejection, audit contents, and adjustment happy/failure paths.',
];
