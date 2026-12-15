/**
 * Fraud/risk review queue readiness (CP-103).
 *
 * CP-103 requires displaying only backend-generated risk flags and
 * explanations, inventing no risk scores or automated frontend decisions,
 * and testing queue filters and review state. The backend generates no risk
 * flags at all, so this registry records the verified reality — including
 * the near-miss signals that must NOT be promoted into a risk queue.
 *
 * Verified evidence (code is authoritative):
 * - The words risk/fraud/flag produce zero hits in non-test server source,
 *   no model or enum exists in `packages/db/prisma/schema.prisma`, and
 *   `docs/FRONTEND_API_MAPPING.md` has no risk row. The only
 *   `/api/v1/admin/*` route is `GET /api/v1/admin/ping`.
 * - `reliabilityScore` (User, Decimal(3,2), default 5.00) is written only by
 *   AttendanceService: +0.1 on check-out (capped at 5) and −penaltyPoints on
 *   dispute resolution (floored at 0). It is selected internally by
 *   BookingService but appears in no DTO: `GET /api/v1/me` returns
 *   id/role/phone/fullName/kycStatus only.
 * - The premium-shift gate is booking eligibility, not fraud detection:
 *   `min_trust_tier > 1` requires `completedShiftsCount >= 10` and
 *   `reliabilityScore >= 4.8`, else 403 TRUST_TIER_LOCKED. No test references
 *   TRUST_TIER_LOCKED. `minTrustTier` itself is employer-set at publish and
 *   echoed in shift/discovery DTOs.
 * - `suspendedUntil` is enforced (booking create and session validation both
 *   throw 403 ACCOUNT_SUSPENDED) but has **no writer**: nothing in the
 *   server sets it, so suspension can only be imposed by direct DB edits.
 *   There is no review workflow, reason, or audit around it.
 * - Ephemeral security controls leave no queueable record: OTP verification
 *   allows 3 attempts (Redis challenge, then OTP_MAX_ATTEMPTS_EXCEEDED); QR
 *   replay uses a Redis NX lock (QR_TOKEN_REPLAYED); geofence violations
 *   throw 422. None persists a flag or explanation for review.
 * - KYC state (KycStatus PENDING/VERIFIED/REJECTED, panVerified) is identity
 *   verification, exposed only to the account owner via /me. Disputes are
 *   service-only (CP-98) and `DisputeStatus.UNDER_REVIEW` has no writer.
 *   Tests cover the reliability adjustments (+0.1 on check-out; dispute
 *   penalty path) at service level; no queue, filter or review state exists
 *   to test.
 */

export type RiskReadinessState = 'blocked';

export interface RiskApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const RISK_API_FACTS: readonly RiskApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it returns no flags, scores or queue data.',
  },
  {
    id: 'me.self',
    route: 'GET /api/v1/me',
    guard: 'Authenticated (self only)',
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'Returns id, role, phone, fullName and kycStatus for the caller. reliabilityScore and suspendedUntil are not exposed.',
  },
  {
    id: 'reliability.service',
    route: '— (service only, no HTTP route)',
    guard: 'AttendanceService internal writes',
    verifiedIn: 'server/api/src/services/attendance-service.ts',
    note: '+0.1 on check-out (cap 5); −penaltyPoints on dispute resolution (floor 0). No read surface for ADMIN.',
  },
  {
    id: 'shift.dto',
    route: 'GET /api/v1/employer/shifts · GET /api/v1/shifts/nearby',
    guard: 'EMPLOYER (own) / WORKER (discovery)',
    verifiedIn: 'server/api/src/routes/shifts.ts',
    note: 'Echo minTrustTier — an employer-set requirement echoed back, not a backend risk assessment.',
  },
  {
    id: 'security.controls',
    route: '— (ephemeral controls, no queue record)',
    guard: 'OTP / QR / geofence checks',
    verifiedIn: 'server/api/src/services/otp-service.ts · qr-service.ts',
    note: 'OTP_MAX_ATTEMPTS_EXCEEDED, QR_TOKEN_REPLAYED and GEOFENCE_VIOLATION reject the attempt; none persists a reviewable flag.',
  },
];

export interface RiskCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: RiskReadinessState;
  reason: string;
}

export const RISK_CAPABILITIES: readonly RiskCapability[] = [
  {
    id: 'queue.display',
    label: 'Review queue listing',
    requestedBehaviour: 'List backend-generated flags awaiting human review.',
    state: 'blocked',
    reason: 'No flag is generated or persisted anywhere; there is no queue endpoint to list from.',
  },
  {
    id: 'flag.detail',
    label: 'Flag detail + explanation',
    requestedBehaviour: 'Show why a flag was raised, with the backend explanation and evidence.',
    state: 'blocked',
    reason:
      'No flag record exists to carry an explanation. Ephemeral rejections (OTP/QR/geofence) are not stored.',
  },
  {
    id: 'queue.filters',
    label: 'Queue filters',
    requestedBehaviour: 'Filter the queue by type, severity, state, entity or date.',
    state: 'blocked',
    reason:
      'No filter contract exists because no queue exists. Filtering invented rows client-side would fabricate the dataset.',
  },
  {
    id: 'review.state',
    label: 'Review state + actions',
    requestedBehaviour: 'Track OPEN → UNDER_REVIEW → RESOLVED with reviewer decisions.',
    state: 'blocked',
    reason:
      'No risk review states exist. DisputeStatus.UNDER_REVIEW is unwritten and dispute-scoped (CP-98); suspendedUntil has no writer or workflow.',
  },
  {
    id: 'freshness',
    label: 'Queue freshness',
    requestedBehaviour: 'Show fetched-at context and ageing for queued flags.',
    state: 'blocked',
    reason: 'No flag payload or timestamp exists to stamp or age.',
  },
];

export interface SignalInventoryRow {
  id: string;
  signal: string;
  backendGenerated: string;
  adminExposed: string;
  frontendRule: string;
}

export const SIGNAL_INVENTORY: readonly SignalInventoryRow[] = [
  {
    id: 'reliability',
    signal: 'reliabilityScore (User, default 5.00)',
    backendGenerated: 'Yes — +0.1 per check-out (cap 5), −penalty on dispute resolution (floor 0)',
    adminExposed: 'No — absent from /me and every DTO',
    frontendRule: 'Never render as a risk score, rank workers by it, or threshold it in the UI.',
  },
  {
    id: 'trust.gate',
    signal: 'Premium trust gate (completedShiftsCount ≥ 10 && reliability ≥ 4.8)',
    backendGenerated: 'Yes — booking eligibility check (403 TRUST_TIER_LOCKED), untested',
    adminExposed: 'No — internal to BookingService',
    frontendRule: 'Eligibility is not fraud. Do not rebuild this gate as a queue filter or flag.',
  },
  {
    id: 'min.trust.tier',
    signal: 'minTrustTier (Shift, employer-set, default 1)',
    backendGenerated: 'No — employer input echoed in shift/discovery DTOs',
    adminExposed: 'Indirectly, inside shift DTOs (EMPLOYER/WORKER scoped)',
    frontendRule: 'A requirement field, not an assessment. Never present as a computed risk tier.',
  },
  {
    id: 'kyc',
    signal: 'kycStatus / panVerified (identity verification)',
    backendGenerated: 'Yes — KYC workflow state (PENDING/VERIFIED/REJECTED)',
    adminExposed: 'Self only via /me; no ADMIN worker read (CP-93)',
    frontendRule: 'Identity state is not a fraud flag. Do not infer risk from KYC status.',
  },
  {
    id: 'suspension',
    signal: 'suspendedUntil (User)',
    backendGenerated:
      'Never written — enforced at booking/session (403 ACCOUNT_SUSPENDED) but settable only via direct DB edits',
    adminExposed: 'No',
    frontendRule:
      'Enforcement without a management path is not a review queue. No suspend/resume controls without backend actions.',
  },
  {
    id: 'otp.qr.geo',
    signal: 'OTP attempts / QR replay / geofence rejections',
    backendGenerated: 'Ephemeral — Redis counters and 422/401 rejections, not persisted',
    adminExposed: 'No',
    frontendRule:
      'Do not reconstruct an event history or flag counts from data the UI never received.',
  },
  {
    id: 'disputes',
    signal: 'ShiftDispute history (OPEN/RESOLVED/REJECTED)',
    backendGenerated: 'Service-only (CP-98); UNDER_REVIEW unwritten',
    adminExposed: 'No read route',
    frontendRule: 'Dispute involvement is not a risk flag. No inference from dispute counts.',
  },
];

export interface NoInventionRule {
  id: string;
  rule: string;
  rationale: string;
}

export const NO_INVENTION_RULES: readonly NoInventionRule[] = [
  {
    id: 'no.scores',
    rule: 'No invented or composite risk scores',
    rationale:
      'reliabilityScore is a service metric with no admin DTO. Deriving a 0–100 risk score, grade or rank from it (or from KYC/disputes) fabricates a backend judgement that does not exist.',
  },
  {
    id: 'no.thresholds',
    rule: 'No frontend thresholds or watchlists',
    rationale:
      'The only backend threshold (4.8 + 10 shifts) is booking eligibility for premium shifts. Reusing it as a queue filter or watchlist would mislabel eligible/ineligible workers as risky/safe.',
  },
  {
    id: 'no.auto.decisions',
    rule: 'No automated frontend decisions',
    rationale:
      'No suspend/hold/ban control may be derived from signals in the UI. suspendedUntil itself has no writer — decisions require explicit backend actions with reason and audit (CP-102 preconditions).',
  },
  {
    id: 'no.inferred.flags',
    rule: 'No inferred flags from adjacent domains',
    rationale:
      'KYC rejection, disputes, OTP failures and geofence rejections are separate domain events. Displaying them as fraud flags without a backend flag + explanation violates the CP-103 display-only contract.',
  },
  {
    id: 'filters.server.contract',
    rule: 'Filters only from a server contract',
    rationale:
      'Queue filters (type/severity/state/date) must be implemented and documented by the backend endpoint. Client-side filtering of an invented list would silently change queue semantics.',
  },
];

export interface ReviewStateFact {
  id: string;
  state: string;
  source: string;
  status: string;
}

export const REVIEW_STATE_FACTS: readonly ReviewStateFact[] = [
  {
    id: 'risk.states',
    state: '(none)',
    source: 'No risk flag model, enum or state machine exists',
    status: 'Absent — the queue has no states to display or transition.',
  },
  {
    id: 'dispute.under.review',
    state: 'UNDER_REVIEW (DisputeStatus)',
    source: 'Dispute domain only; no writer (CP-97/CP-98)',
    status: 'Not a risk state. Must not be borrowed as queue review state.',
  },
  {
    id: 'suspended',
    state: 'ACCOUNT_SUSPENDED (403 enforcement)',
    source: 'suspendedUntil read at booking/session; never written',
    status: 'Enforcement without workflow: no OPEN/REVIEWING/RESOLVED lifecycle, reason or audit.',
  },
];

export type RiskTestState = 'covered' | 'untested' | RiskReadinessState;

export interface RiskTestCheck {
  id: string;
  scenario: string;
  state: RiskTestState;
  evidence: string;
}

export const RISK_TEST_CHECKS: readonly RiskTestCheck[] = [
  {
    id: 'reliability.checkout',
    scenario: 'Check-out increments reliabilityScore by 0.1 (cap 5)',
    state: 'covered',
    evidence:
      'attendance-service.test.ts asserts min(5, before + 0.1) after the check-in→check-out lifecycle.',
  },
  {
    id: 'reliability.penalty',
    scenario: 'Dispute resolution applies reliability penalty',
    state: 'covered',
    evidence:
      'attendance-service.test.ts exercises open → resolve with penaltyPoints 0.2 (service level).',
  },
  {
    id: 'trust.gate',
    scenario: 'Premium trust gate rejects with 403 TRUST_TIER_LOCKED',
    state: 'untested',
    evidence:
      'No test references TRUST_TIER_LOCKED; the ≥10 shifts / ≥4.8 branch is never asserted.',
  },
  {
    id: 'flag.generation',
    scenario: 'Backend generates a persisted risk flag with explanation',
    state: 'untested',
    evidence: 'No risk/fraud code exists in non-test server source; there is nothing to generate.',
  },
  {
    id: 'queue.filters',
    scenario: 'Queue filters (type/severity/state/date) behave per contract',
    state: 'untested',
    evidence: 'No queue endpoint or filter contract exists to exercise.',
  },
  {
    id: 'review.transitions',
    scenario: 'Review-state transitions + reviewer permissions',
    state: 'untested',
    evidence:
      'No risk review states or actions exist; borrowed UNDER_REVIEW is unwritten and dispute-scoped.',
  },
  {
    id: 'display',
    scenario: 'Queue/flag rendering from backend payload',
    state: 'blocked',
    evidence: 'No endpoint returns flags; any rendering today would be fabrication.',
  },
  {
    id: 'no.invention',
    scenario: 'UI invents no scores, thresholds or auto-decisions',
    state: 'blocked',
    evidence:
      'The page renders no score, ranking or action by construction, but there is no data surface to assert the negative against end-to-end.',
  },
];

export interface RiskTestStatus {
  id: string;
  label: string;
  state: 'pass' | RiskReadinessState;
  evidence: string;
}

export const RISK_TEST_STATUS: readonly RiskTestStatus[] = [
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
    label: 'No fabricated queue, flags or requests',
    state: 'pass',
    evidence: 'No flag row, explanation or queue request is rendered or sent.',
  },
  {
    id: 'no.invented.scores',
    label: 'No invented scores or automated decisions',
    state: 'pass',
    evidence:
      'The page computes no score, applies no threshold and renders no decision control; near-miss signals are documented as non-displayable.',
  },
  {
    id: 'queue',
    label: 'Queue rendering',
    state: 'blocked',
    evidence: 'The backend generates and persists no risk flags.',
  },
  {
    id: 'explanations',
    label: 'Flag explanations',
    state: 'blocked',
    evidence: 'No flag record exists to carry a backend explanation.',
  },
  {
    id: 'filters',
    label: 'Queue filter behaviour',
    state: 'blocked',
    evidence: 'No filter contract exists to test.',
  },
  {
    id: 'review.state',
    label: 'Review-state behaviour',
    state: 'blocked',
    evidence: 'No risk review states or transitions exist.',
  },
];

export const RISK_UNBLOCK_STEPS: readonly string[] = [
  'Build backend flag generation first: persisted risk/fraud flags with type, entity, backend explanation and evidence references — generated server-side only, never inferred by clients.',
  'Add an ADMIN-guarded queue endpoint with a documented filter contract (type/severity/state/date), pagination and string-safe DTOs; register it in the permission registry.',
  'Define review states and transitions server-side (e.g. OPEN → UNDER_REVIEW → RESOLVED/DISMISSED) with reviewer identity, reason and audit rows; do not borrow DisputeStatus.UNDER_REVIEW.',
  'Give suspendedUntil a sanctioned write path (explicit action with reason + audit, CP-102 preconditions) or remove the dead enforcement field — enforcement without a workflow must not be presented as review.',
  'Add backend tests: flag generation rules, queue filter combinations, pagination, review transitions, 401/403 permissions, and assertions that reliability/KYC/dispute signals alone never create flags.',
  'Render the queue display-only (no scores, thresholds or auto-decisions computed in the frontend) with loading/error/empty states, then re-run filter and review-state tests (Postgres + Redis; CI is authoritative).',
];
