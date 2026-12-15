/**
 * Attendance monitoring readiness (CP-97).
 *
 * CP-97 requires check-in/out and verification states displayed from the
 * backend, without treating raw location as proof, with data-freshness and
 * dispute-state tests. No HTTP attendance route exists for check-in, check-out
 * or disputes, and no ADMIN attendance read exists, so this registry records
 * the verified blockers instead of inventing a monitoring dataset.
 *
 * Verified evidence:
 * - `server/api/src/routes/attendance.ts` registers only
 *   `POST /api/v1/attendance/selfie-upload-url` (WORKER) and
 *   `GET /api/v1/attendance/selfie-read-url` (EMPLOYER/ADMIN). It receives
 *   `_attendanceService` and never uses it.
 * - `AttendanceService.checkIn/checkOut/openDispute/resolveDispute` have no
 *   HTTP routes. They are exercised only by direct service tests
 *   (`attendance-service.test.ts`) and the e2e journey, which calls the
 *   service in-process.
 * - Approved backend logic lives in the service layer: QR TOTP
 *   verify-and-consume (`EXPIRED_QR_TOKEN`, `QR_TOKEN_REPLAYED`) and a
 *   PostGIS geofence check (`ST_DWithin` against the store radius,
 *   `GEOFENCE_VIOLATION`). Distance is computed server-side.
 * - Only backend-computed evidence is stored: `checkInAt`,
 *   `checkInDistanceM`, `checkInSelfieKey`, `checkOutAt`. The
 *   `checkInLocation`/`checkOutLocation` columns have no writer anywhere;
 *   raw latitude/longitude are never persisted.
 * - `BookingStatus` is CONFIRMED/STANDBY/CHECKED_IN/COMPLETED/NO_SHOW/
 *   CANCELLED/DISPUTED. `DisputeStatus` includes UNDER_REVIEW, but no code
 *   writes it; resolution sets RESOLVED or REJECTED.
 * - `GET /api/v1/bookings` is WORKER-only and self-scoped. There is no ADMIN
 *   attendance list/detail endpoint, no polling/freshness contract and no
 *   audit-read route (GAP-02).
 */

export type AttendanceReadinessState = 'blocked';

export interface AttendanceCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: AttendanceReadinessState;
  reason: string;
}

export const ATTENDANCE_CAPABILITIES: readonly AttendanceCapability[] = [
  {
    id: 'checkin-display',
    label: 'Check-in display',
    requestedBehaviour: 'Show worker check-in time, selfie evidence status and geofence verdict.',
    state: 'blocked',
    reason:
      'Check-in is service-only with no HTTP route, and no ADMIN attendance read exists to return booking check-in fields.',
  },
  {
    id: 'checkout-display',
    label: 'Check-out display',
    requestedBehaviour: 'Show worker check-out time and completion state.',
    state: 'blocked',
    reason:
      'Check-out is service-only with no HTTP route. BOOKING_COMPLETED audit exists, but there is no admin read surface for it.',
  },
  {
    id: 'verification-states',
    label: 'Verification states',
    requestedBehaviour: 'Display QR/geofence verification outcomes per booking.',
    state: 'blocked',
    reason:
      'QR and geofence verdicts are computed inside checkIn but never exposed through an API. Only the stored distance survives.',
  },
  {
    id: 'freshness',
    label: 'Data freshness',
    requestedBehaviour:
      'Poll or refresh attendance with an explicit fetched-at time and stale state.',
    state: 'blocked',
    reason:
      'No attendance endpoint exists to poll. A freshness badge without a timestamped payload would fabricate liveness.',
  },
  {
    id: 'dispute-states',
    label: 'Dispute states',
    requestedBehaviour: 'Display open/resolved dispute state alongside the booking.',
    state: 'blocked',
    reason:
      'openDispute/resolveDispute are service-only. No ADMIN dispute read route exists; /disputes is a gated readiness page.',
  },
  {
    id: 'location-evidence',
    label: 'Location evidence',
    requestedBehaviour:
      'Show only approved backend location verdicts, never raw coordinates as proof.',
    state: 'blocked',
    reason:
      'The backend stores distance, not coordinates. There is no admin payload to display, and raw location columns are never written.',
  },
];

export interface AttendanceApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const ATTENDANCE_API_FACTS: readonly AttendanceApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it returns no attendance data.',
  },
  {
    id: 'selfie.upload',
    route: 'POST /api/v1/attendance/selfie-upload-url',
    guard: "requireRole('WORKER')",
    verifiedIn: 'server/api/src/routes/attendance.ts',
    note: 'Issues a signed upload URL for an attendance selfie. It does not record check-in.',
  },
  {
    id: 'selfie.read',
    route: 'GET /api/v1/attendance/selfie-read-url',
    guard: "requireRole('EMPLOYER', 'ADMIN')",
    verifiedIn: 'server/api/src/routes/attendance.ts',
    note: 'Signs any known attendance-selfies/ key; no booking-ownership check and no audit entry (known gap).',
  },
  {
    id: 'service.lifecycle',
    route: '— (service only, no HTTP route)',
    guard: 'Assigned worker / dispute participants / adminId parameter',
    verifiedIn: 'server/api/src/services/attendance-service.ts',
    note: 'checkIn, checkOut, openDispute and resolveDispute exist only as service methods; the route file ignores the injected service.',
  },
  {
    id: 'worker.bookings',
    route: 'GET /api/v1/bookings',
    guard: "requireRole('WORKER')",
    verifiedIn: 'server/api/src/routes/bookings.ts',
    note: 'Returns the caller’s own bookings only; ADMIN cannot use it as a monitoring feed.',
  },
];

export type VerificationCheckState = 'verified' | 'blocked';

export interface VerificationCheck {
  id: string;
  control: string;
  state: VerificationCheckState;
  evidence: string;
}

export const VERIFICATION_CHECKS: readonly VerificationCheck[] = [
  {
    id: 'qr.verify',
    control: 'QR TOTP verification',
    state: 'verified',
    evidence:
      'QrService.verifyAndConsumeQrToken runs verifySync against the store seed; invalid/expired codes throw EXPIRED_QR_TOKEN (422).',
  },
  {
    id: 'qr.replay',
    control: 'QR replay rejection',
    state: 'verified',
    evidence: 'Consumed tokens are rejected with QR_TOKEN_REPLAYED (422) in qr-service.ts.',
  },
  {
    id: 'geofence',
    control: 'Geofence distance verdict (approved backend logic)',
    state: 'verified',
    evidence:
      'GeofenceService uses ST_DWithin against the store geofence_radius_m; outside throws GEOFENCE_VIOLATION (422) with the server-computed distance. Only distanceMeters is stored.',
  },
  {
    id: 'state.guard',
    control: 'Booking state and ownership guards',
    state: 'verified',
    evidence:
      'checkIn requires the assigned worker and CONFIRMED status (409 INVALID_BOOKING_STATE otherwise); checkOut requires CHECKED_IN.',
  },
  {
    id: 'http.exposure',
    control: 'HTTP exposure of check-in/out',
    state: 'blocked',
    evidence:
      'No route calls AttendanceService. Worker/employer/admin clients cannot trigger or observe check-in/out over HTTP.',
  },
  {
    id: 'admin.display',
    control: 'ADMIN verification-state display',
    state: 'blocked',
    evidence:
      'No endpoint returns booking status, checkInDistanceM or selfie key to ADMIN, so verdicts cannot be rendered or tested.',
  },
];

export interface BookingStatusFact {
  id: string;
  status: string;
  meaning: string;
  writtenBy: string;
}

export const BOOKING_STATUS_MODEL: readonly BookingStatusFact[] = [
  {
    id: 'confirmed',
    status: 'CONFIRMED',
    meaning: 'Booking accepted; the only state from which check-in is allowed.',
    writtenBy: 'BookingService.createBooking',
  },
  {
    id: 'standby',
    status: 'STANDBY',
    meaning: 'Waitlist/backfill placeholder; check-in is rejected from this state.',
    writtenBy: 'Booking status enum (no admin-visible writer in routes)',
  },
  {
    id: 'checked-in',
    status: 'CHECKED_IN',
    meaning: 'QR + geofence passed; check-in time, distance and selfie key stored.',
    writtenBy: 'AttendanceService.checkIn (service only)',
  },
  {
    id: 'completed',
    status: 'COMPLETED',
    meaning: 'Checked out; reliability incremented and BOOKING_COMPLETED audited.',
    writtenBy: 'AttendanceService.checkOut (service only)',
  },
  {
    id: 'no-show',
    status: 'NO_SHOW',
    meaning: 'Worker did not attend; no writer was found in the attendance service.',
    writtenBy: 'No writer found',
  },
  {
    id: 'cancelled',
    status: 'CANCELLED',
    meaning: 'Booking cancelled by the worker before check-in.',
    writtenBy: 'BookingService.cancelBooking',
  },
  {
    id: 'disputed',
    status: 'DISPUTED',
    meaning: 'A dispute is open against the booking.',
    writtenBy: 'AttendanceService.openDispute (service only)',
  },
];

export interface DisputeStatusFact {
  id: string;
  status: string;
  meaning: string;
  writtenBy: string;
}

export const DISPUTE_STATUS_MODEL: readonly DisputeStatusFact[] = [
  {
    id: 'open',
    status: 'OPEN',
    meaning: 'Dispute raised by a booking participant; booking moves to DISPUTED.',
    writtenBy: 'AttendanceService.openDispute (service only)',
  },
  {
    id: 'under-review',
    status: 'UNDER_REVIEW',
    meaning: 'Declared intermediate review state.',
    writtenBy: 'No writer found',
  },
  {
    id: 'resolved',
    status: 'RESOLVED',
    meaning: 'Admin accepted the dispute; optional reliability penalty applied.',
    writtenBy: 'AttendanceService.resolveDispute (service only)',
  },
  {
    id: 'rejected',
    status: 'REJECTED',
    meaning: 'Admin rejected the dispute.',
    writtenBy: 'AttendanceService.resolveDispute (service only)',
  },
];

export type AttendanceFieldClassification = 'operational' | 'verdict' | 'evidence' | 'restricted';

export interface AttendanceField {
  id: string;
  fields: string;
  source: string;
  classification: AttendanceFieldClassification;
  policy: string;
}

export const ATTENDANCE_FIELDS: readonly AttendanceField[] = [
  {
    id: 'operational',
    fields: 'status, checkInAt, checkOutAt, createdAt',
    source: 'ShiftBooking',
    classification: 'operational',
    policy:
      'Display candidates once an ADMIN read exists. Timestamps are server-written; render with an explicit timezone and fetched-at context.',
  },
  {
    id: 'verdict',
    fields: 'checkInDistanceM (+ store geofence_radius_m)',
    source: 'ShiftBooking / Store',
    classification: 'verdict',
    policy:
      'The only approved location proof: a server-computed distance against the store radius. Display distance and radius together; never present it as raw GPS truth.',
  },
  {
    id: 'evidence',
    fields: 'checkInSelfieKey',
    source: 'ShiftBooking (attendance-selfies/ namespace)',
    classification: 'evidence',
    policy:
      'Biometric evidence. Exclude from monitoring lists; access requires booking-scoped, purpose-bound, short-lived signed URLs with audit logging.',
  },
  {
    id: 'restricted',
    fields: 'checkInLocation, checkOutLocation',
    source: 'ShiftBooking (geography columns)',
    classification: 'restricted',
    policy:
      'Precise coordinates are restricted data and currently have no writer. Do not add coordinate writes or displays without an approved purpose, retention and access audit.',
  },
];

export interface FreshnessRequirement {
  id: string;
  requirement: string;
  state: AttendanceReadinessState;
  evidence: string;
}

export const FRESHNESS_REQUIREMENTS: readonly FreshnessRequirement[] = [
  {
    id: 'payload.timestamp',
    requirement: 'Every attendance payload carries a server fetched-at/generated-at timestamp.',
    state: 'blocked',
    evidence: 'No attendance read endpoint exists to stamp or return.',
  },
  {
    id: 'poll.contract',
    requirement:
      'A documented poll interval (or explicit manual refresh) with stale marking after a threshold.',
    state: 'blocked',
    evidence:
      'CP-87 defines this pattern for verified signals only. Attendance has no signal to poll, so no interval can be honored or tested.',
  },
  {
    id: 'no.realtime.claim',
    requirement: 'The UI must not claim live monitoring without a realtime channel.',
    state: 'blocked',
    evidence:
      'No websocket/attendance channel is registered. The page therefore claims no liveness at all.',
  },
  {
    id: 'clock.skew',
    requirement:
      'Staleness compares client receipt time with the server timestamp, tolerating clock skew.',
    state: 'blocked',
    evidence: 'Untestable until an endpoint returns server time with attendance records.',
  },
];

export interface AttendanceTestStatus {
  id: string;
  label: string;
  state: 'pass' | AttendanceReadinessState;
  evidence: string;
}

export const ATTENDANCE_TEST_STATUS: readonly AttendanceTestStatus[] = [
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
    label: 'No fabricated attendance, location or requests',
    state: 'pass',
    evidence:
      'No attendance rows are rendered, no coordinates are shown and no attendance/feed request is sent.',
  },
  {
    id: 'checkin',
    label: 'Check-in state rendering',
    state: 'blocked',
    evidence: 'No HTTP check-in route and no ADMIN read endpoint exist.',
  },
  {
    id: 'checkout',
    label: 'Check-out state rendering',
    state: 'blocked',
    evidence: 'No HTTP check-out route and no ADMIN read endpoint exist.',
  },
  {
    id: 'verification',
    label: 'QR/geofence verdict rendering',
    state: 'blocked',
    evidence:
      'Verdicts are service-internal; only distance is stored and no payload exposes it to ADMIN.',
  },
  {
    id: 'freshness',
    label: 'Freshness/stale behaviour',
    state: 'blocked',
    evidence: 'No timestamped attendance payload exists to poll, age or mark stale.',
  },
  {
    id: 'dispute.states',
    label: 'Dispute state rendering',
    state: 'blocked',
    evidence:
      'Dispute open/resolve are service-only with no ADMIN read route (see also /disputes).',
  },
  {
    id: 'location.safety',
    label: 'Raw location never shown as proof',
    state: 'blocked',
    evidence:
      'Policy is documented and raw coordinates are never written, but there is no display surface to assert against.',
  },
];

export const ATTENDANCE_UNBLOCK_STEPS: readonly string[] = [
  'Register HTTP check-in/check-out routes (or an explicit decision that attendance stays service-internal) and an ADMIN-guarded attendance read endpoint with an allow-listed DTO.',
  'Expose only approved verdicts: booking status, server timestamps, checkInDistanceM with the store radius, and dispute state. Keep raw coordinates and selfie keys out of list payloads.',
  'Fix the selfie read route to require booking-scoped, purpose-bound access with short expiry and an audit entry before selfie evidence is shown.',
  'Define the freshness contract: server timestamp per payload, poll interval, stale threshold and clock-skew handling; register any realtime channel explicitly if one ships.',
  'Add backend tests for 401, 403 (WORKER/EMPLOYER scope), QR expired/replayed, geofence violation, invalid booking-state transitions, dispute open/resolve, empty results and stale marking.',
  'Register the verified routes in the permission registry, then render monitoring with loading/error/empty/stale states and re-run freshness and dispute-state tests.',
];
