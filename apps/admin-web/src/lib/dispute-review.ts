/**
 * Attendance dispute review readiness (CP-98).
 *
 * CP-98 requires evidence review and resolution only where the backend
 * supports it, preservation of original evidence and audit trail, and tests
 * for resolution permissions and history. No dispute HTTP route exists, so
 * this registry records the verified blockers instead of inventing an
 * evidence-review surface.
 *
 * Verified evidence (code is authoritative):
 * - No dispute route is registered anywhere: `server/api/src/routes` contains
 *   no dispute path, `app.ts` registers none, and the only `/api/v1/admin/*`
 *   route is `GET /api/v1/admin/ping`. `POST /api/v1/bookings` handlers are
 *   claim, list and cancel only.
 * - `docs/FRONTEND_API_MAPPING.md` marks `POST
 *   /api/v1/bookings/:bookingId/dispute` and `POST
 *   /api/v1/admin/disputes/:disputeId/resolve` as `VERIFIED`, but neither is
 *   registered. Same doc/code mismatch pattern as CP-91; code wins.
 * - `AttendanceService.openDispute(userId, bookingId, reason)`: participant
 *   only (booking worker or the shift's store employer) — 403 FORBIDDEN
 *   otherwise, 404 BOOKING_NOT_FOUND, 409 DISPUTE_ALREADY_OPEN. Sets booking
 *   status to DISPUTED (previous status is overwritten, not preserved),
 *   creates the dispute OPEN, and writes audit `DISPUTE_OPENED` with the
 *   raiser's ID but `actorType SYSTEM_CRON` and no metadata.
 * - `AttendanceService.resolveDispute(adminId, disputeId, {resolution,
 *   penaltyPoints})`: 404 DISPUTE_NOT_FOUND, 409 DISPUTE_ALREADY_RESOLVED
 *   (only OPEN is resolvable). Writes status RESOLVED/REJECTED plus
 *   `resolvedById`; an optional reliability penalty is clamped at ≥ 0. Audit
 *   `DISPUTE_RESOLVED` records actorType ADMIN_USER but no metadata — the
 *   resolution value and penalty are not persisted in the audit row.
 * - `ShiftDispute` schema also has `proposedWagePaise` and `resolutionNote`;
 *   neither column has a writer anywhere in the server code.
 * - Tests: `attendance-service.test.ts` covers the open → resolve happy path
 *   with a 0.2 penalty. No test covers the 403/409/404 guards, resolution
 *   permissions over HTTP (no route exists) or audit/history contents (no
 *   read route exists — GAP-02).
 */

export type DisputeReviewState = 'blocked';

export interface DisputeReviewCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: DisputeReviewState;
  reason: string;
}

export const DISPUTE_REVIEW_CAPABILITIES: readonly DisputeReviewCapability[] = [
  {
    id: 'evidence.review',
    label: 'Evidence review',
    requestedBehaviour:
      'Show the dispute reason, raiser, timestamps and booking evidence (check-in verdict, selfie, times) for review.',
    state: 'blocked',
    reason:
      'No dispute read/list/detail route exists. The only service entry points are openDispute and resolveDispute, neither reachable over HTTP.',
  },
  {
    id: 'resolution.action',
    label: 'Resolution action',
    requestedBehaviour: 'Resolve or reject a dispute with an optional reliability penalty.',
    state: 'blocked',
    reason:
      'resolveDispute is service-only with no HTTP route. The existing /disputes form is gated on the unregistered disputes.resolve.write permission and renders no controls.',
  },
  {
    id: 'history',
    label: 'Resolution history',
    requestedBehaviour: 'List past disputes with resolver, decision, penalty and note.',
    state: 'blocked',
    reason:
      'No audit or dispute read route exists (GAP-02), and the resolution note column is never written, so no history can be fetched or rendered.',
  },
  {
    id: 'preservation.display',
    label: 'Original evidence preservation',
    requestedBehaviour:
      'Display preserved original evidence and confirm it was not mutated by review.',
    state: 'blocked',
    reason:
      'Preservation cannot be verified without a read route: opening a dispute overwrites the booking status and the audit rows carry no metadata.',
  },
  {
    id: 'freshness',
    label: 'Review data freshness',
    requestedBehaviour: 'Show fetched-at context for dispute records under review.',
    state: 'blocked',
    reason: 'No dispute payload exists to stamp; a freshness badge would fabricate liveness.',
  },
];

export interface DisputeApiFact {
  id: string;
  claim: string;
  codeReality: string;
  state: 'mismatch' | 'absent';
}

export const DISPUTE_API_FACTS: readonly DisputeApiFact[] = [
  {
    id: 'doc.open',
    claim: 'docs/FRONTEND_API_MAPPING.md: POST /api/v1/bookings/:bookingId/dispute — VERIFIED',
    codeReality:
      'routes/bookings.ts registers only claim, list and cancel. No dispute path exists in any route file or in app.ts.',
    state: 'mismatch',
  },
  {
    id: 'doc.resolve',
    claim:
      'docs/FRONTEND_API_MAPPING.md: POST /api/v1/admin/disputes/:disputeId/resolve — VERIFIED',
    codeReality:
      'The only registered /api/v1/admin/* route is GET /api/v1/admin/ping (routes/me.ts). The resolve route does not exist.',
    state: 'mismatch',
  },
  {
    id: 'doc.list',
    claim:
      'docs/FRONTEND_API_MAPPING.md: GET /api/v1/admin/disputes and audit-logs — MISSING_BACKEND_API',
    codeReality: 'Correctly marked missing; no dispute list or audit-read route is registered.',
    state: 'absent',
  },
  {
    id: 'service.open',
    claim: 'AttendanceService.openDispute — participant-only dispute opening',
    codeReality:
      'Service-only. Guards: 403 FORBIDDEN (non-participant), 404 BOOKING_NOT_FOUND, 409 DISPUTE_ALREADY_OPEN.',
    state: 'absent',
  },
  {
    id: 'service.resolve',
    claim: 'AttendanceService.resolveDispute — OPEN-only resolution with optional penalty',
    codeReality:
      'Service-only. Guards: 404 DISPUTE_NOT_FOUND, 409 DISPUTE_ALREADY_RESOLVED; penalty clamped at ≥ 0.',
    state: 'absent',
  },
];

export interface DisputeEvidenceSource {
  id: string;
  evidence: string;
  source: string;
  writtenBy: string;
  reviewState: DisputeReviewState;
  note: string;
}

export const DISPUTE_EVIDENCE_SOURCES: readonly DisputeEvidenceSource[] = [
  {
    id: 'reason',
    evidence: 'reason (free text), status, createdAt, raisedById',
    source: 'ShiftDispute',
    writtenBy: 'AttendanceService.openDispute',
    reviewState: 'blocked',
    note: 'Persisted on open, but no route returns it to ADMIN for review.',
  },
  {
    id: 'booking.attendance',
    evidence: 'checkInAt, checkInDistanceM, checkOutAt',
    source: 'ShiftBooking',
    writtenBy: 'AttendanceService.checkIn/checkOut (service only)',
    reviewState: 'blocked',
    note: 'The approved geofence verdict and times that a reviewer would assess; no read surface.',
  },
  {
    id: 'selfie',
    evidence: 'checkInSelfieKey (attendance-selfies/ namespace)',
    source: 'ShiftBooking',
    writtenBy: 'AttendanceService.checkIn',
    reviewState: 'blocked',
    note: 'Biometric evidence; the selfie read route signs any known key without booking ownership or audit (known gap).',
  },
  {
    id: 'audit',
    evidence: 'DISPUTE_OPENED / DISPUTE_RESOLVED audit rows',
    source: 'AdminAuditLog',
    writtenBy: 'AttendanceService (inside dispute transactions)',
    reviewState: 'blocked',
    note: 'Written but unreadable: no audit-read route exists (GAP-02), and rows carry no metadata.',
  },
  {
    id: 'proposed.wage',
    evidence: 'proposedWagePaise',
    source: 'ShiftDispute',
    writtenBy: 'No writer found',
    reviewState: 'blocked',
    note: 'Schema-only column; never populated, so it must not appear as reviewable evidence.',
  },
  {
    id: 'resolution.note',
    evidence: 'resolutionNote',
    source: 'ShiftDispute',
    writtenBy: 'No writer found',
    reviewState: 'blocked',
    note: 'Schema-only column; resolveDispute does not write it, so no rationale is preserved.',
  },
];

export interface DisputePreservationGap {
  id: string;
  gap: string;
  requirement: string;
  currentState: string;
  state: DisputeReviewState;
}

export const DISPUTE_PRESERVATION_GAPS: readonly DisputePreservationGap[] = [
  {
    id: 'booking.status',
    gap: 'original booking status before dispute',
    requirement: 'Preserve the pre-dispute booking state so review can reconstruct what changed.',
    currentState:
      'openDispute overwrites status to DISPUTED; the previous value is not stored anywhere.',
    state: 'blocked',
  },
  {
    id: 'audit.metadata',
    gap: 'audit metadata (resolution, penalty, reason)',
    requirement:
      'Record the decision, penalty and dispute reason in the audit row in the same transaction.',
    currentState: 'DISPUTE_OPENED and DISPUTE_RESOLVED rows are written with no metadata field.',
    state: 'blocked',
  },
  {
    id: 'audit.actor',
    gap: 'correct actor attribution',
    requirement: 'Attribute DISPUTE_OPENED to the raising user with the correct actor type.',
    currentState:
      'openDispute stores the raiser ID as actorId but sets actorType SYSTEM_CRON; DISPUTE_RESOLVED correctly uses ADMIN_USER.',
    state: 'blocked',
  },
  {
    id: 'resolution.note',
    gap: 'resolution rationale',
    requirement: 'Persist the resolver note alongside the decision.',
    currentState:
      'resolutionNote column exists but has no writer; resolveDispute accepts only resolution and penaltyPoints.',
    state: 'blocked',
  },
  {
    id: 'read.route',
    gap: 'verifiable preservation history',
    requirement:
      'An ADMIN read route that returns dispute history and audit entries for verification.',
    currentState:
      'No dispute or audit read route exists (GAP-02), so preservation cannot be demonstrated.',
    state: 'blocked',
  },
];

export interface DisputeGuardCheck {
  id: string;
  guard: string;
  expected: string;
  codeEvidence: string;
  state: 'covered' | 'untested' | DisputeReviewState;
  testEvidence: string;
}

export const DISPUTE_GUARD_CHECKS: readonly DisputeGuardCheck[] = [
  {
    id: 'open.happy',
    guard: 'Open dispute → resolve with penalty',
    expected: 'Dispute OPEN → RESOLVED with reliability penalty applied',
    codeEvidence: 'openDispute then resolveDispute inside transactions, each writing an audit row.',
    state: 'covered',
    testEvidence:
      'attendance-service.test.ts: opens a dispute and allows admin to resolve it with reliability penalty (0.2).',
  },
  {
    id: 'open.participant',
    guard: 'Non-participant opens a dispute',
    expected: '403 FORBIDDEN',
    codeEvidence: 'openDispute checks workerId and store employerId before writing.',
    state: 'untested',
    testEvidence: 'No test asserts the participant-only rule or that no dispute row is created.',
  },
  {
    id: 'open.already',
    guard: 'Open a dispute on an already-disputed booking',
    expected: '409 DISPUTE_ALREADY_OPEN',
    codeEvidence: 'openDispute rejects status DISPUTED before the transaction.',
    state: 'untested',
    testEvidence: 'No test asserts the duplicate-open guard.',
  },
  {
    id: 'resolve.notfound',
    guard: 'Resolve a non-existent dispute',
    expected: '404 DISPUTE_NOT_FOUND',
    codeEvidence: 'resolveDispute checks findUnique first.',
    state: 'untested',
    testEvidence: 'No test asserts the 404.',
  },
  {
    id: 'resolve.already',
    guard: 'Resolve an already-resolved (or rejected) dispute',
    expected: '409 DISPUTE_ALREADY_RESOLVED',
    codeEvidence: 'resolveDispute allows only status OPEN.',
    state: 'untested',
    testEvidence:
      'No test asserts the double-resolution guard or that the first decision is unchanged.',
  },
  {
    id: 'resolve.http.permissions',
    guard: 'HTTP resolution permission and role checks',
    expected: '401 unauthenticated, 403 non-ADMIN',
    codeEvidence: 'No route exists to attach preHandler role guards to.',
    state: 'blocked',
    testEvidence:
      'There is no resolution endpoint to exercise; service tests call resolveDispute directly with an adminId parameter.',
  },
  {
    id: 'history.read',
    guard: 'Resolution history read and audit contents',
    expected: 'ADMIN list/detail returning preserved history',
    codeEvidence: 'No dispute list, detail or audit-read route is registered (GAP-02).',
    state: 'blocked',
    testEvidence:
      'Nothing to assert against; audit row contents cannot be verified through an API.',
  },
];

export interface DisputeReviewTestStatus {
  id: string;
  label: string;
  state: 'pass' | DisputeReviewState;
  evidence: string;
}

export const DISPUTE_REVIEW_TEST_STATUS: readonly DisputeReviewTestStatus[] = [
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
    label: 'No fabricated evidence, history or controls',
    state: 'pass',
    evidence:
      'No dispute record, evidence value or resolution control is rendered and no dispute request is sent.',
  },
  {
    id: 'id.shape',
    label: 'Dispute ID shape check',
    state: 'pass',
    evidence: 'The route labels UUID-shaped and malformed IDs without claiming the dispute exists.',
  },
  {
    id: 'evidence.render',
    label: 'Evidence review rendering',
    state: 'blocked',
    evidence: 'No dispute read route exists to return evidence.',
  },
  {
    id: 'resolution.action',
    label: 'Resolution action over HTTP',
    state: 'blocked',
    evidence: 'resolveDispute has no HTTP route; the /disputes form stays gated.',
  },
  {
    id: 'permissions.test',
    label: 'Resolution permission tests (401/403)',
    state: 'blocked',
    evidence: 'No endpoint exists to attach role guards or assert rejections against.',
  },
  {
    id: 'invalid.state',
    label: 'Invalid resolution transitions (404/409)',
    state: 'blocked',
    evidence:
      'Guards exist in code but no test covers DISPUTE_NOT_FOUND or DISPUTE_ALREADY_RESOLVED.',
  },
  {
    id: 'history.test',
    label: 'History and audit-content tests',
    state: 'blocked',
    evidence:
      'No read route exists (GAP-02); audit metadata is absent, so contents cannot be asserted.',
  },
];

export const DISPUTE_REVIEW_UNBLOCK_STEPS: readonly string[] = [
  'Register an ADMIN-guarded dispute list/detail endpoint with an allow-listed DTO (reason, status, timestamps, booking attendance verdict, resolver and decision) — never raw coordinates or unscoped selfie URLs.',
  'Register the dispute open and resolve routes with participant/ADMIN role guards, or document an explicit decision that dispute handling stays service-internal; then fix the two VERIFIED rows in docs/FRONTEND_API_MAPPING.md to match code.',
  'Preserve history: keep the pre-dispute booking status, write resolution metadata (decision, penalty, reason, note) into the audit row in the same transaction, and fix DISPUTE_OPENED actorType attribution.',
  'Add an ADMIN audit-read route (GAP-02) so preservation and resolution history are verifiable through the API.',
  'Add backend tests for participant-only open, DISPUTE_ALREADY_OPEN, DISPUTE_NOT_FOUND, DISPUTE_ALREADY_RESOLVED, HTTP 401/403 resolution permissions, empty lists and audit row contents; assert the first decision is unchanged on double resolution.',
  'Register the verified routes in the permission registry, then render evidence review with loading/error/empty states and re-run permission, invalid-transition and history tests.',
];

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Shape check only; there is no API to verify that the dispute exists. */
export function isDisputeIdShape(value: string): boolean {
  return UUID_SHAPE.test(value);
}
