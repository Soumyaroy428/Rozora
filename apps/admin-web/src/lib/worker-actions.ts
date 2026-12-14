/**
 * Worker verification decisions readiness (CP-94).
 *
 * CP-94 permits only backend-supported decisions and reason codes, requires
 * preserved audit history and asks for approve/reject/resubmit flow tests.
 *
 * Verified evidence (code is authoritative):
 * - `server/api/src/app.ts` registers no ADMIN KYC review or worker decision
 *   route. The only `/api/v1/admin/*` route is `GET /api/v1/admin/ping`
 *   (`routes/me.ts`).
 * - KYC routes are WORKER/EMPLOYER submissions (`routes/kyc.ts`). They accept
 *   no admin actor, decision, target worker or reason.
 * - `KycStatus` is `PENDING | VERIFIED | REJECTED`. There is no
 *   more-information state, rejection-reason column or resubmission record
 *   (`packages/db/prisma/schema.prisma`).
 * - Provider rejection codes (`AADHAAR_VERIFICATION_FAILED`, `PAN_INVALID`,
 *   underage handling) are verification-provider output, not an admin reason
 *   catalogue (`services/kyc-provider.ts`, `services/kyc-service.ts`).
 * - `KycService` writes no `AdminAuditLog` entry. The only audit writes are
 *   `BOOKING_COMPLETED`, `DISPUTE_OPENED` and `DISPUTE_RESOLVED` in
 *   `services/attendance-service.ts`, and no audit-read route exists (GAP-02).
 * - `docs/FRONTEND_API_MAPPING.md` marks pending/review KYC routes `VERIFIED`,
 *   but `app.ts` registers neither. The code is authoritative.
 */

export type DecisionState = 'blocked';

export interface WorkerDecisionAction {
  id: 'approve' | 'reject' | 'resubmit';
  label: string;
  requiredBehaviour: string;
  state: DecisionState;
  evidence: string;
}

export const WORKER_DECISION_ACTIONS: readonly WorkerDecisionAction[] = [
  {
    id: 'approve',
    label: 'Approve',
    requiredBehaviour: 'PENDING → VERIFIED by a server-confirmed ADMIN actor.',
    state: 'blocked',
    evidence:
      'No ADMIN decision route exists. VERIFIED is only set by the provider-driven UPI penny-drop flow for the authenticated WORKER/EMPLOYER caller.',
  },
  {
    id: 'reject',
    label: 'Reject',
    requiredBehaviour:
      'PENDING → REJECTED by a server-confirmed ADMIN actor with a persisted reason code.',
    state: 'blocked',
    evidence:
      'No decision route, admin reason schema or reason column exists. REJECTED is only set when provider Aadhaar/PAN verification fails.',
  },
  {
    id: 'resubmit',
    label: 'Request resubmission',
    requiredBehaviour:
      'REJECTED → PENDING (or a dedicated resubmission state) with a persisted request and a worker notification.',
    state: 'blocked',
    evidence:
      'No resubmission route, state or notification exists. A worker can only re-run provider verification, which overwrites the status without a review record.',
  },
];

export interface WorkerDecisionControl {
  id: string;
  label: string;
  state: 'verified' | 'blocked';
  evidence: string;
}

export const WORKER_DECISION_CONTROLS: readonly WorkerDecisionControl[] = [
  {
    id: 'console.gate',
    label: 'ADMIN console gate',
    state: 'verified',
    evidence:
      'AdminShell requires a server-confirmed ADMIN session; browser-tested unauthenticated and non-ADMIN access.',
  },
  {
    id: 'generic.rbac',
    label: 'Generic ADMIN route RBAC (401/403)',
    state: 'verified',
    evidence:
      'rbac.test.ts asserts 401 UNAUTHORIZED without a session and 403 FORBIDDEN for WORKER access to ADMIN routes.',
  },
  {
    id: 'action.authorization',
    label: 'Action-specific authorization',
    state: 'blocked',
    evidence:
      'No worker-decision route exists, so there is no server-side action guard to exercise or test.',
  },
  {
    id: 'transition.machine',
    label: 'Exact approve/reject/resubmit transitions',
    state: 'blocked',
    evidence:
      'KycStatus has no resubmission state and no admin transition route. Status changes come only from provider results for the submitting user.',
  },
  {
    id: 'reason.enforcement',
    label: 'Reason codes required and persisted',
    state: 'blocked',
    evidence:
      'No admin reason catalogue, request schema or reason column exists. Provider rejection strings are not reviewable admin reason codes.',
  },
  {
    id: 'decision.audit',
    label: 'Decision audit trail',
    state: 'blocked',
    evidence:
      'KycService writes no AdminAuditLog entry. Only AttendanceService writes audit actions (booking/dispute events).',
  },
  {
    id: 'audit.read',
    label: 'Audit history read surface',
    state: 'blocked',
    evidence:
      'No admin audit-log read route exists (GAP-02), so preserved history cannot be displayed or verified.',
  },
  {
    id: 'duplicate.decision',
    label: 'Duplicate or replayed decision handling',
    state: 'blocked',
    evidence: 'No transition endpoint exists to enforce or test idempotency/conflict handling.',
  },
];

export interface WorkerReasonCode {
  id: string;
  code: string;
  source: string;
  meaning: string;
  usableForAdminDecision: 'no';
}

export const WORKER_REASON_CODES: readonly WorkerReasonCode[] = [
  {
    id: 'status.pending',
    code: 'PENDING',
    source: 'KycStatus enum',
    meaning: 'Verification steps are incomplete; not a decision reason.',
    usableForAdminDecision: 'no',
  },
  {
    id: 'status.verified',
    code: 'VERIFIED',
    source: 'KycStatus enum',
    meaning: 'All provider checks passed; a status, not a reason code.',
    usableForAdminDecision: 'no',
  },
  {
    id: 'status.rejected',
    code: 'REJECTED',
    source: 'KycStatus enum',
    meaning: 'A provider check failed; no admin reason is stored.',
    usableForAdminDecision: 'no',
  },
  {
    id: 'provider.aadhaar',
    code: 'AADHAAR_VERIFICATION_FAILED, AADHAAR_REJECTED',
    source: 'services/kyc-provider.ts, services/kyc-service.ts',
    meaning: 'Mock/provider Aadhaar failure output; not an admin-selectable catalogue.',
    usableForAdminDecision: 'no',
  },
  {
    id: 'provider.pan',
    code: 'PAN_INVALID, PAN_REJECTED',
    source: 'services/kyc-provider.ts, services/kyc-service.ts',
    meaning: 'Mock/provider PAN failure output; not an admin-selectable catalogue.',
    usableForAdminDecision: 'no',
  },
  {
    id: 'provider.underage',
    code: 'UNDERAGE_WORKER',
    source: 'services/kyc-service.ts',
    meaning: 'Aadhaar response under 18; an AppError code, not a persisted review reason.',
    usableForAdminDecision: 'no',
  },
  {
    id: 'admin.catalogue',
    code: '—',
    source: 'No source',
    meaning: 'No ADMIN reason catalogue, schema or storage column exists.',
    usableForAdminDecision: 'no',
  },
];

export interface AuditRequirement {
  id: string;
  field: string;
  requirement: string;
  currentState: string;
  state: DecisionState;
}

export const WORKER_DECISION_AUDIT: readonly AuditRequirement[] = [
  {
    id: 'actor',
    field: 'actorId, actorType',
    requirement: 'Server-derived ADMIN identity for every decision; never client-supplied.',
    currentState: 'AdminAuditLog supports the fields, but no KYC decision writes a row.',
    state: 'blocked',
  },
  {
    id: 'action',
    field: 'action',
    requirement:
      'Distinct action per decision, e.g. WORKER_KYC_APPROVED / REJECTED / RESUBMIT_REQUESTED.',
    currentState: 'Only BOOKING_COMPLETED, DISPUTE_OPENED and DISPUTE_RESOLVED are written today.',
    state: 'blocked',
  },
  {
    id: 'target',
    field: 'targetId',
    requirement: 'The reviewed worker ID on every decision entry.',
    currentState: 'No worker decision entry exists.',
    state: 'blocked',
  },
  {
    id: 'metadata',
    field: 'metadata (from, to, reasonCode, note)',
    requirement:
      'Persist previous state, next state, reason code and optional note in the same transaction as the transition.',
    currentState: 'No decision metadata is written for KYC.',
    state: 'blocked',
  },
  {
    id: 'timestamp',
    field: 'createdAt',
    requirement: 'Server timestamp retained with the entry and never overwritten.',
    currentState: 'Field exists; no KYC decision entry uses it.',
    state: 'blocked',
  },
  {
    id: 'history.read',
    field: 'history read',
    requirement: 'Read route or detail section that displays preserved decision history to ADMIN.',
    currentState: 'No admin audit-log read route exists (GAP-02).',
    state: 'blocked',
  },
];

export interface WorkerDecisionTestStatus {
  id: string;
  label: string;
  state: 'pass' | DecisionState;
  evidence: string;
}

export const WORKER_DECISION_TEST_STATUS: readonly WorkerDecisionTestStatus[] = [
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
    id: 'id.shape',
    label: 'Worker ID shape check',
    state: 'pass',
    evidence: 'The route labels UUID-shaped and malformed IDs without claiming the worker exists.',
  },
  {
    id: 'no.fabrication',
    label: 'No decision controls or requests',
    state: 'pass',
    evidence:
      'No approve/reject/resubmit control is rendered and no decision, reason or audit request is sent.',
  },
  {
    id: 'approve',
    label: 'Approve flow',
    state: 'blocked',
    evidence: 'No ADMIN decision route or target transition exists.',
  },
  {
    id: 'reject',
    label: 'Reject flow with reason code',
    state: 'blocked',
    evidence: 'No ADMIN decision route, reason catalogue, schema or stored reason exists.',
  },
  {
    id: 'resubmit',
    label: 'Resubmit flow',
    state: 'blocked',
    evidence: 'No resubmission route, state or notification exists.',
  },
  {
    id: 'reason.enforcement',
    label: 'Reason required and validated',
    state: 'blocked',
    evidence: 'No request schema or policy-bound validation can be exercised.',
  },
  {
    id: 'unauthorized.action',
    label: 'Unauthorized action attempt',
    state: 'blocked',
    evidence:
      'Generic ADMIN 403 behaviour is tested, but there is no decision route to attempt without authorization.',
  },
  {
    id: 'audit.preserved',
    label: 'Audit entry for each decision',
    state: 'blocked',
    evidence:
      'No decision route writes an audit entry, so actor/target/from/to/reason cannot be asserted or read back.',
  },
  {
    id: 'duplicate.decision',
    label: 'Duplicate or replayed decision',
    state: 'blocked',
    evidence: 'No transition endpoint exists to enforce or test idempotency/conflict handling.',
  },
];

export const WORKER_DECISION_UNBLOCK_STEPS: readonly string[] = [
  'Define and register an ADMIN-guarded worker KYC decision endpoint with exact transitions: approve PENDING → VERIFIED, reject PENDING → REJECTED, and resubmit only after adding a persisted resubmission state.',
  'Add an admin reason-code catalogue, request schema and storage column; enforce required codes for reject/resubmit and reject unknown codes.',
  'Write an AdminAuditLog entry in the same transaction as every accepted decision with actor, action, targetId, from/to state, reason code, note and server timestamp.',
  'Add a worker notification path for resubmission requests and reject invalid transitions or duplicate decisions (for example 409).',
  'Add an ADMIN audit-log read route and backend tests for 401, 403 (WORKER/EMPLOYER), missing worker, invalid transition, duplicate decision, missing reason, accepted decision and audit contents.',
  'Register the verified route in the permission registry, then render decision controls with loading/error/confirmation states and re-run unauthorized-action and audit tests.',
];
