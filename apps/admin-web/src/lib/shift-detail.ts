/**
 * Shift detail and intervention readiness (CP-96).
 *
 * CP-96 requires the full shift lifecycle with audit data, intervention
 * actions only where the backend explicitly supports them, and tests for
 * invalid state transitions.
 *
 * Verified evidence (code is authoritative):
 * - `server/api/src/routes/shifts.ts` registers no ADMIN shift detail or
 *   intervention route. Only EMPLOYER publish/edit/cancel and WORKER nearby
 *   discovery exist; the only `/api/v1/admin/*` route is admin ping.
 * - Lifecycle writes: publish sets OPEN; BookingService sets FILLED when
 *   `slotsFilled >= slotsTotal` and resets FILLED → OPEN when a worker cancels
 *   a booking; `editShift` allows OPEN only (409 SHIFT_NOT_EDITABLE);
 *   `cancelShift` allows OPEN/FILLED only (409 SHIFT_NOT_CANCELLABLE).
 * - No server code writes ShiftStatus.IN_PROGRESS or COMPLETED. Those enum
 *   values have no writer; AttendanceService completes a ShiftBooking
 *   (`COMPLETED`), not the shift row. `attendance-service.test.ts` and the e2e
 *   journey assert booking completion, not shift completion.
 * - Invalid-transition guards exist in `shift-service.ts`, but no test asserts
 *   SHIFT_NOT_EDITABLE, SHIFT_NOT_CANCELLABLE, SHIFT_NOT_FOUND or
 *   INVALID_TIME_WINDOW.
 * - Shift has `createdAt` only: no state-history table, no transition reason
 *   and no reviewer attribution.
 * - Shift lifecycle transitions write no AdminAuditLog entry. AttendanceService
 *   writes BOOKING_COMPLETED, DISPUTE_OPENED and DISPUTE_RESOLVED, but
 *   BOOKING_COMPLETED uses the worker ID with actorType SYSTEM_CRON and no
 *   metadata; no audit-read route exists (GAP-02).
 */

export type ShiftDetailState = 'blocked';
export type ShiftTransitionTestState = 'untested' | 'blocked';

export interface ShiftLifecycleStage {
  id: string;
  status: string;
  writtenBy: string;
  trigger: string;
  adminVisible: 'no';
  evidence: string;
}

export const SHIFT_LIFECYCLE_STAGES: readonly ShiftLifecycleStage[] = [
  {
    id: 'open',
    status: 'OPEN',
    writtenBy: 'ShiftService.publishShift',
    trigger: 'Employer publishes a shift, or a booking cancellation resets FILLED → OPEN.',
    adminVisible: 'no',
    evidence: 'Default status on create; no ADMIN detail route exposes it.',
  },
  {
    id: 'filled',
    status: 'FILLED',
    writtenBy: 'BookingService.createBooking',
    trigger: 'A booking raises slotsFilled to slotsTotal inside the row-locked transaction.',
    adminVisible: 'no',
    evidence: 'booking-stampede.test.ts asserts a 1-slot shift becomes FILLED after one claim.',
  },
  {
    id: 'in-progress',
    status: 'IN_PROGRESS',
    writtenBy: 'No writer',
    trigger: 'No code path sets this status.',
    adminVisible: 'no',
    evidence:
      'The enum value exists in schema.prisma, but no server code writes IN_PROGRESS. Attendance activity changes booking status only.',
  },
  {
    id: 'completed',
    status: 'COMPLETED',
    writtenBy: 'No writer',
    trigger: 'No code path sets this status.',
    adminVisible: 'no',
    evidence:
      'AttendanceService sets ShiftBooking.COMPLETED on checkout. The parent Shift row stays FILLED; no shift completion writer exists.',
  },
  {
    id: 'cancelled',
    status: 'CANCELLED',
    writtenBy: 'ShiftService.cancelShift',
    trigger: 'Employer cancels an OPEN or FILLED shift, releasing escrow.',
    adminVisible: 'no',
    evidence:
      'shifts.test.ts covers the happy path and refund; no test covers rejection from IN_PROGRESS, COMPLETED or CANCELLED.',
  },
];

export interface ShiftTransitionCheck {
  id: string;
  transition: string;
  expectedGuard: string;
  codeEvidence: string;
  state: ShiftTransitionTestState;
  testEvidence: string;
}

export const SHIFT_TRANSITION_CHECKS: readonly ShiftTransitionCheck[] = [
  {
    id: 'edit.non-open',
    transition: 'Edit FILLED / IN_PROGRESS / COMPLETED / CANCELLED shift',
    expectedGuard: '409 SHIFT_NOT_EDITABLE',
    codeEvidence: 'shift-service.ts checks `existing.status !== OPEN` before update.',
    state: 'untested',
    testEvidence:
      'No test builds a non-OPEN shift and asserts the 409 code. Only the OPEN edit happy path is tested.',
  },
  {
    id: 'cancel.non-cancellable',
    transition: 'Cancel IN_PROGRESS / COMPLETED / CANCELLED shift',
    expectedGuard: '409 SHIFT_NOT_CANCELLABLE',
    codeEvidence: 'shift-service.ts allows only OPEN or FILLED before releasing escrow.',
    state: 'untested',
    testEvidence: 'No test asserts the guard or that escrow remains untouched on rejection.',
  },
  {
    id: 'missing.shift',
    transition: 'Edit or cancel a non-existent shift',
    expectedGuard: '404 SHIFT_NOT_FOUND',
    codeEvidence: 'Both methods check `findUnique` and throw 404.',
    state: 'untested',
    testEvidence: 'No route test asserts 404 for edit or cancel.',
  },
  {
    id: 'invalid.window',
    transition: 'Publish with endTime at or before startTime',
    expectedGuard: '400 INVALID_TIME_WINDOW',
    codeEvidence: 'publishShift compares end <= start before creating escrow.',
    state: 'untested',
    testEvidence: 'No test asserts the time-window guard or that no escrow hold occurs.',
  },
  {
    id: 'admin.intervene',
    transition: 'ADMIN cancel, pause, force-complete or reassign a shift',
    expectedGuard: 'No route; no supported transition',
    codeEvidence: 'No ADMIN shift route is registered in app.ts.',
    state: 'blocked',
    testEvidence: 'There is no admin intervention endpoint to exercise or reject.',
  },
];

export interface ShiftInterventionAction {
  id: string;
  label: string;
  requiredBackendSupport: string;
  state: ShiftDetailState;
  evidence: string;
}

export const SHIFT_INTERVENTION_ACTIONS: readonly ShiftInterventionAction[] = [
  {
    id: 'cancel',
    label: 'Cancel shift',
    requiredBackendSupport:
      'An ADMIN-guarded transition with an actor, reason, escrow refund and audit entry.',
    state: 'blocked',
    evidence:
      'cancelShift is EMPLOYER-only and owner-checked. ADMIN cannot call it, and there is no admin override route.',
  },
  {
    id: 'force-complete',
    label: 'Force complete',
    requiredBackendSupport:
      'A defined shift-completion transition plus booking settlement rules and audit history.',
    state: 'blocked',
    evidence:
      'No code writes ShiftStatus.COMPLETED. AttendanceService completes bookings; the shift row remains FILLED.',
  },
  {
    id: 'reassign',
    label: 'Reassign or requeue',
    requiredBackendSupport:
      'A booking-reassignment contract, worker notification and refund/settlement rules.',
    state: 'blocked',
    evidence: 'No reassignment route, DTO or notification path exists.',
  },
  {
    id: 'pause',
    label: 'Pause or hold',
    requiredBackendSupport: 'A persisted paused state, worker notification and resume semantics.',
    state: 'blocked',
    evidence:
      'ShiftStatus has no paused state and no route accepts a pause/hold decision. IN_PROGRESS is unused.',
  },
];

export interface ShiftAuditRequirement {
  id: string;
  field: string;
  requirement: string;
  currentState: string;
  state: ShiftDetailState;
}

export const SHIFT_AUDIT_REQUIREMENTS: readonly ShiftAuditRequirement[] = [
  {
    id: 'history',
    field: 'shift state history',
    requirement: 'Append every transition with previous/next state and timestamp.',
    currentState: 'No shift history table exists; Shift has createdAt only.',
    state: 'blocked',
  },
  {
    id: 'actor',
    field: 'actorId, actorType',
    requirement: 'Correct server-derived actor for employer, worker, system or admin events.',
    currentState:
      'Shift transitions write no audit row. BOOKING_COMPLETED stores the worker ID as actorId with actorType SYSTEM_CRON.',
    state: 'blocked',
  },
  {
    id: 'action',
    field: 'action, targetId',
    requirement: 'Explicit shift event names targeting the shift (or booking) ID.',
    currentState:
      'Only BOOKING_COMPLETED, DISPUTE_OPENED and DISPUTE_RESOLVED actions are written; no shift action exists.',
    state: 'blocked',
  },
  {
    id: 'metadata',
    field: 'metadata (from, to, reason)',
    requirement:
      'Persist state change, intervention reason and related IDs in the same transaction.',
    currentState:
      'Existing audit rows write no metadata; disputes store a separate reason/status but no shift transition.',
    state: 'blocked',
  },
  {
    id: 'read',
    field: 'history read',
    requirement: 'ADMIN detail section or route that displays preserved lifecycle/audit history.',
    currentState: 'No admin audit-log read route exists (GAP-02).',
    state: 'blocked',
  },
];

export interface ShiftDetailTestStatus {
  id: string;
  label: string;
  state: 'pass' | ShiftDetailState;
  evidence: string;
}

export const SHIFT_DETAIL_TEST_STATUS: readonly ShiftDetailTestStatus[] = [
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
    label: 'Shift ID shape check',
    state: 'pass',
    evidence: 'The route labels UUID-shaped and malformed IDs without claiming the shift exists.',
  },
  {
    id: 'no.fabrication',
    label: 'No fabricated lifecycle, audit or intervention controls',
    state: 'pass',
    evidence:
      'No shift record, transition history or action control is rendered and no shift request is sent.',
  },
  {
    id: 'detail',
    label: 'Full shift detail rendering',
    state: 'blocked',
    evidence: 'No ADMIN shift detail endpoint or shared response DTO exists.',
  },
  {
    id: 'lifecycle',
    label: 'Lifecycle history rendering',
    state: 'blocked',
    evidence: 'No shift state-history source exists; IN_PROGRESS/COMPLETED have no writer.',
  },
  {
    id: 'audit',
    label: 'Audit data rendering',
    state: 'blocked',
    evidence: 'No shift audit entries are written and no audit-read route exists.',
  },
  {
    id: 'actions',
    label: 'Intervention actions',
    state: 'blocked',
    evidence:
      'No ADMIN intervention route exists. Employer edit/cancel cannot be used by an ADMIN.',
  },
  {
    id: 'invalid.edit',
    label: 'Invalid edit transition rejected',
    state: 'blocked',
    evidence: 'SHIFT_NOT_EDITABLE is enforced in code but not covered by a test.',
  },
  {
    id: 'invalid.cancel',
    label: 'Invalid cancel transition rejected',
    state: 'blocked',
    evidence: 'SHIFT_NOT_CANCELLABLE is enforced in code but not covered by a test.',
  },
  {
    id: 'unauthorized.action',
    label: 'Unauthorized intervention attempt',
    state: 'blocked',
    evidence:
      'Generic ADMIN 403 behaviour is tested, but there is no intervention route to attempt without authorization.',
  },
];

export const SHIFT_DETAIL_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded shift detail endpoint with an allow-listed DTO covering lifecycle state, slots, employer/store context and financial fields with documented exposure.',
  'Add an append-only shift state-history source (or explicit shift audit actions) recording actor, action, target, from/to state, reason and server timestamp in the same transaction as each transition.',
  'Define and implement only explicit ADMIN interventions (for example cancel with reason/refund). Do not reuse employer routes; add a paused/completed state only with defined semantics and notifications.',
  'Add backend tests for invalid edit, invalid cancel, missing shift, invalid time window, unauthorized/forbidden intervention, invalid transitions and audit contents; assert escrow is untouched on rejection.',
  'Add an ADMIN audit-read route and register the verified detail route in the permission registry, then render lifecycle/history with loading/error/empty states and re-run the transition and audit tests.',
];

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Shape check only; there is no API to verify that the shift exists. */
export function isShiftIdShape(value: string): boolean {
  return UUID_SHAPE.test(value);
}
