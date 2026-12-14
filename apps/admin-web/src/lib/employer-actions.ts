/**
 * Employer verification actions readiness (CP-91).
 *
 * CP-91 permits approve/reject/request-more-info only when the backend supports
 * those exact transitions. It does not, so every action stays blocked and the
 * detail page renders no action controls.
 *
 * Verified evidence (code is authoritative):
 * - The only ADMIN-guarded route is `GET /api/v1/admin/ping`
 *   (`server/api/src/routes/me.ts`); `server/api/src/app.ts` registers no
 *   admin KYC or employer verification routes.
 * - KYC submission routes are WORKER/EMPLOYER-only and provider-driven
 *   (`server/api/src/routes/kyc.ts`, `services/kyc-service.ts`). They accept no
 *   admin actor, decision or reason.
 * - `KycStatus` is `PENDING | VERIFIED | REJECTED`; no request-more-info state
 *   exists (`packages/db/prisma/schema.prisma`).
 * - No admin review-reason schema exists (`packages/validators`); the only
 *   `rejectionReason` values are provider output (`services/kyc-provider.ts`).
 * - `KycService` writes no `AdminAuditLog` entry. The only audit writes are
 *   `BOOKING_COMPLETED`, `DISPUTE_OPENED` and `DISPUTE_RESOLVED` in
 *   `services/attendance-service.ts`.
 * - `docs/FRONTEND_API_MAPPING.md` marks pending/review KYC routes `VERIFIED`,
 *   but neither is registered in `server/api/src/app.ts`. The mapping document
 *   is stale for these routes.
 */

export interface EmployerVerificationAction {
  id: 'approve' | 'reject' | 'request-more-info';
  label: string;
  requiredTransition: string;
  state: 'blocked';
  evidence: string;
}

export const EMPLOYER_VERIFICATION_ACTIONS: readonly EmployerVerificationAction[] = [
  {
    id: 'approve',
    label: 'Approve',
    requiredTransition: 'PENDING → VERIFIED by a server-confirmed ADMIN actor',
    state: 'blocked',
    evidence:
      'No verification-decision route exists. VERIFIED is only set by the provider-driven UPI penny-drop flow for the authenticated WORKER/EMPLOYER caller.',
  },
  {
    id: 'reject',
    label: 'Reject',
    requiredTransition:
      'PENDING → REJECTED by a server-confirmed ADMIN actor with a persisted reason',
    state: 'blocked',
    evidence:
      'No decision route or admin reason input exists. REJECTED is only set when provider Aadhaar/PAN verification fails; provider rejection reasons are not admin-supplied.',
  },
  {
    id: 'request-more-info',
    label: 'Request more information',
    requiredTransition: 'PENDING → a persisted more-information state plus a notification path',
    state: 'blocked',
    evidence:
      'KycStatus has no more-information state and no notification route exists, so this transition cannot be represented or delivered.',
  },
];

export interface EmployerVerificationControl {
  id: string;
  label: string;
  state: 'verified' | 'blocked';
  evidence: string;
}

export const EMPLOYER_VERIFICATION_CONTROLS: readonly EmployerVerificationControl[] = [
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
      'rbac.test.ts asserts 401 UNAUTHORIZED without a session and 403 FORBIDDEN for WORKER access to ADMIN routes; a 403 does not trigger re-authentication.',
  },
  {
    id: 'action.authorization',
    label: 'Action-specific authorization',
    state: 'blocked',
    evidence:
      'No verification-action route exists, so there is no server-side action guard to exercise or test.',
  },
  {
    id: 'transition.machine',
    label: 'Exact approve/reject/request-more-info transitions',
    state: 'blocked',
    evidence:
      'KycStatus lacks a more-information state; status changes come only from provider results for the submitting user. There is no admin transition endpoint.',
  },
  {
    id: 'reason.enforcement',
    label: 'Reason requirement and persistence',
    state: 'blocked',
    evidence:
      'No admin decision schema, request field or storage column exists. Provider rejectionReason values are not admin review reasons.',
  },
  {
    id: 'audit.trail',
    label: 'Decision audit trail',
    state: 'blocked',
    evidence:
      'KycService writes no AdminAuditLog entry. Only AttendanceService writes audit actions (booking/dispute events), and no audit read route exists (GAP-02).',
  },
];

export interface EmployerVerificationTestStatus {
  id: string;
  label: string;
  state: 'pass' | 'blocked';
  evidence: string;
}

export const EMPLOYER_VERIFICATION_TEST_STATUS: readonly EmployerVerificationTestStatus[] = [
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
    label: 'No action controls or decision requests',
    state: 'pass',
    evidence:
      'No approve/reject/request-more-info button is rendered and no verification-decision request is sent.',
  },
  {
    id: 'approve',
    label: 'Approve transition',
    state: 'blocked',
    evidence: 'No ADMIN decision route or target transition exists.',
  },
  {
    id: 'reject',
    label: 'Reject transition with reason',
    state: 'blocked',
    evidence: 'No ADMIN decision route, reason schema or persisted reason exists.',
  },
  {
    id: 'request.more.info',
    label: 'Request-more-info transition',
    state: 'blocked',
    evidence: 'No more-information status and no notification route exist.',
  },
  {
    id: 'reason.enforcement',
    label: 'Reason required where policy demands',
    state: 'blocked',
    evidence: 'No request schema or policy-bound validation can be exercised.',
  },
  {
    id: 'unauthorized.action',
    label: 'Unauthorized action attempt',
    state: 'blocked',
    evidence:
      'Generic ADMIN 403 behavior is tested, but there is no action route to attempt without authorization.',
  },
  {
    id: 'audit.trail',
    label: 'Audit entry for each decision',
    state: 'blocked',
    evidence:
      'No decision route writes an audit entry, so actor/target/from/to/reason cannot be asserted.',
  },
  {
    id: 'duplicate.decision',
    label: 'Duplicate or replayed decision',
    state: 'blocked',
    evidence: 'No transition endpoint exists to enforce or test idempotency/conflict handling.',
  },
];

export const EMPLOYER_VERIFICATION_UNBLOCK_STEPS: readonly string[] = [
  'Define and register an ADMIN-guarded employer verification decision endpoint with exact transitions: approve PENDING → VERIFIED, reject PENDING → REJECTED, and request-more-info only after adding a persisted more-information status.',
  'Add and enforce a request schema for the decision reason where policy requires it; persist actor, target, previous state, next state, reason and timestamp.',
  'Reject invalid transitions and duplicate decisions (for example 409) and write an audit entry in the same transaction for every accepted and rejected decision.',
  'Add an ADMIN audit-log read route and backend tests for 401, 403 (WORKER/EMPLOYER), missing employer, invalid transition, duplicate decision, missing reason, accepted decision and audit contents.',
  'Register the verified route in the permission registry, then render action controls with loading/error/confirmation states and re-run the unauthorized-action and audit tests.',
];
