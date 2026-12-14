/**
 * Shift management list readiness (CP-95).
 *
 * CP-95 requires an ADMIN-visible shift list with status and date filters.
 * No ADMIN shift route exists, so this registry records the verified blockers
 * instead of inventing a dataset, filter contract or pagination model.
 *
 * Verified evidence:
 * - `server/api/src/routes/shifts.ts` registers only:
 *   `GET /api/v1/shifts/nearby` (WORKER, OPEN shifts near the caller),
 *   `POST /api/v1/shifts` (EMPLOYER), `GET /api/v1/employer/shifts`
 *   (EMPLOYER), `PATCH /api/v1/shifts/:shiftId` (EMPLOYER) and
 *   `POST /api/v1/shifts/:shiftId/cancel` (EMPLOYER).
 * - `GET /api/v1/employer/shifts` calls `listEmployerShifts(employerId)` with
 *   `where: { store: { employerId } }` and `orderBy: { startTime: 'desc' }`.
 *   It accepts no status/date query, page or cursor and returns no total.
 * - The only `/api/v1/admin/*` route is `GET /api/v1/admin/ping`
 *   (`routes/me.ts`).
 * - `ShiftDto` lives in `services/shift-service.ts`; it is not exported through
 *   `@rozora/shared-types`, and `@rozora/api-client` exposes only a generic
 *   `HttpClient` with no shift list method.
 * - `ShiftStatus` is OPEN/FILLED/IN_PROGRESS/COMPLETED/CANCELLED. The database
 *   has `@@index([status, startTime])`, but an index is not an API filter
 *   contract, and no admin endpoint accepts either filter.
 * - The live overview already documents that active shifts are unavailable
 *   (`apps/admin-web/src/lib/live.ts`).
 */

export type ShiftReadinessState = 'blocked';

export interface ShiftCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: ShiftReadinessState;
  reason: string;
}

export const SHIFT_CAPABILITIES: readonly ShiftCapability[] = [
  {
    id: 'list',
    label: 'Admin-visible shift list',
    requestedBehaviour: 'Display every shift visible to an administrator across employers.',
    state: 'blocked',
    reason:
      'No ADMIN shift list endpoint exists. The only shift list is EMPLOYER-only and scoped to the caller’s own stores.',
  },
  {
    id: 'status.filter',
    label: 'Status filter',
    requestedBehaviour:
      'Filter the admin shift list by OPEN, FILLED, IN_PROGRESS, COMPLETED or CANCELLED.',
    state: 'blocked',
    reason:
      'The employer listing accepts no status parameter. ShiftStatus exists, but no API query contract exposes it to ADMIN.',
  },
  {
    id: 'date.filter',
    label: 'Date filter',
    requestedBehaviour: 'Filter shifts by start date or a date range.',
    state: 'blocked',
    reason:
      'No start/end date query parameters exist. The employer listing always returns all of the caller’s shifts sorted by start time.',
  },
  {
    id: 'pagination',
    label: 'Pagination and total count',
    requestedBehaviour: 'Page through a stable ordering with a total count.',
    state: 'blocked',
    reason:
      'No page/cursor parameters, limit or total count exist, so a list cannot be paged or bounded safely.',
  },
  {
    id: 'employer.context',
    label: 'Employer and store context',
    requestedBehaviour: 'Show which employer and store own each shift in the admin view.',
    state: 'blocked',
    reason:
      'ShiftDto exposes storeId only. There is no ADMIN shift payload or store-name join, so employer context cannot be rendered.',
  },
];

export interface ShiftApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const SHIFT_API_FACTS: readonly ShiftApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it does not return shifts.',
  },
  {
    id: 'employer.list',
    route: 'GET /api/v1/employer/shifts',
    guard: "requireRole('EMPLOYER')",
    verifiedIn: 'server/api/src/routes/shifts.ts',
    note: 'Owner-scoped `where: { store: { employerId } }`, sorted by startTime desc; no filters, pagination or total.',
  },
  {
    id: 'worker.nearby',
    route: 'GET /api/v1/shifts/nearby',
    guard: "requireRole('WORKER')",
    verifiedIn: 'server/api/src/routes/shifts.ts',
    note: 'OPEN shifts near the caller only; distances and worker-specific filtering, not an admin directory.',
  },
  {
    id: 'employer.write',
    route:
      'POST /api/v1/shifts, PATCH /api/v1/shifts/:shiftId, POST /api/v1/shifts/:shiftId/cancel',
    guard: "requireRole('EMPLOYER')",
    verifiedIn: 'server/api/src/routes/shifts.ts',
    note: 'Employer-owned writes; they prove lifecycle routes exist, not an admin read or intervention surface.',
  },
];

export interface ShiftStatusFact {
  id: string;
  status: string;
  meaning: string;
  adminFilterSupported: 'no';
}

export const SHIFT_STATUS_MODEL: readonly ShiftStatusFact[] = [
  {
    id: 'open',
    status: 'OPEN',
    meaning: 'Published and accepting bookings; default state on publish.',
    adminFilterSupported: 'no',
  },
  {
    id: 'filled',
    status: 'FILLED',
    meaning: 'All slots are booked; no further worker can join.',
    adminFilterSupported: 'no',
  },
  {
    id: 'in-progress',
    status: 'IN_PROGRESS',
    meaning: 'Shift window is active and attendance may be recorded.',
    adminFilterSupported: 'no',
  },
  {
    id: 'completed',
    status: 'COMPLETED',
    meaning: 'Shift finished and settlement/booking completion applied.',
    adminFilterSupported: 'no',
  },
  {
    id: 'cancelled',
    status: 'CANCELLED',
    meaning: 'Employer cancelled an OPEN or FILLED shift.',
    adminFilterSupported: 'no',
  },
];

export type ShiftFieldClassification = 'operational' | 'financial' | 'content' | 'internal';

export interface ShiftField {
  id: string;
  fields: string;
  source: string;
  classification: ShiftFieldClassification;
  policy: string;
}

export const SHIFT_LIST_FIELDS: readonly ShiftField[] = [
  {
    id: 'operational',
    fields:
      'title, roleCategory, minTrustTier, startTime, endTime, slotsTotal, slotsFilled, status',
    source: 'Shift (via ShiftDto)',
    classification: 'operational',
    policy:
      'Primary list columns. Times render in an explicit timezone; slot counts must not contradict the status shown.',
  },
  {
    id: 'financial',
    fields: 'hourlyWagePaise, totalWagePaise, platformFeePaise, gstPaise, standbyBonusPaise',
    source: 'Shift',
    classification: 'financial',
    policy:
      'Financial records are restricted data. If shown in an admin list, access must be purpose-bound and audited; never expose them publicly.',
  },
  {
    id: 'content',
    fields: 'microSop',
    source: 'Shift',
    classification: 'content',
    policy:
      'Store-authored instructions. Render as escaped text only (no HTML), and do not display it in a list row unless an approved summary field exists.',
  },
  {
    id: 'internal',
    fields: 'id, storeId',
    source: 'Shift (via ShiftDto)',
    classification: 'internal',
    policy:
      'Identifiers used for routing and joins. A storeId is not a store name; employer context requires a joined, allow-listed field.',
  },
];

export interface ShiftFilterTest {
  id: string;
  filter: string;
  requestedBehaviour: string;
  state: ShiftReadinessState;
  evidence: string;
}

export const SHIFT_FILTER_TESTS: readonly ShiftFilterTest[] = [
  {
    id: 'status',
    filter: 'Status filter',
    requestedBehaviour:
      'Return only shifts matching one status and a non-matching status returns no rows.',
    state: 'blocked',
    evidence:
      'No admin endpoint accepts a status query. The employer listing returns every caller-owned shift regardless of status.',
  },
  {
    id: 'date',
    filter: 'Date filter',
    requestedBehaviour:
      'Bound results by start date/time and handle inclusive boundaries and timezones.',
    state: 'blocked',
    evidence:
      'No date query parameters exist. Sorting by startTime desc is not filtering, and no timezone contract is defined.',
  },
  {
    id: 'combined',
    filter: 'Combined status + date',
    requestedBehaviour: 'Apply status and date filters together with a stable sort.',
    state: 'blocked',
    evidence: 'Neither filter exists, so their combination cannot be implemented or asserted.',
  },
  {
    id: 'empty',
    filter: 'Empty result',
    requestedBehaviour: 'Show a genuine empty state when filters match no shifts.',
    state: 'blocked',
    evidence:
      'No filtered endpoint exists to return zero rows. Rendering an empty state against invented data would be dishonest.',
  },
  {
    id: 'pagination',
    filter: 'Pagination boundary',
    requestedBehaviour: 'Verify first/last page, cursor stability and out-of-range handling.',
    state: 'blocked',
    evidence: 'No page/cursor or total count exists to exercise boundaries.',
  },
];

export interface ShiftTestStatus {
  id: string;
  label: string;
  state: 'pass' | ShiftReadinessState;
  evidence: string;
}

export const SHIFT_TEST_STATUS: readonly ShiftTestStatus[] = [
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
    label: 'No fabricated shifts, controllers or requests',
    state: 'pass',
    evidence:
      'No shift rows are rendered, no filter controls are shown and no shift request is sent.',
  },
  {
    id: 'list',
    label: 'Admin shift list rendering',
    state: 'blocked',
    evidence: 'No ADMIN shift list endpoint or shared response DTO exists.',
  },
  {
    id: 'status.filter',
    label: 'Status filter',
    state: 'blocked',
    evidence: 'No status query parameter or server-side filter exists.',
  },
  {
    id: 'date.filter',
    label: 'Date filter',
    state: 'blocked',
    evidence: 'No date range query parameters or timezone contract exist.',
  },
  {
    id: 'combined',
    label: 'Combined filters and stable sort',
    state: 'blocked',
    evidence: 'No combined filter endpoint exists; the employer sort is not an admin contract.',
  },
  {
    id: 'empty',
    label: 'Empty filter result',
    state: 'blocked',
    evidence: 'No filtered endpoint exists to produce a genuine zero-row response.',
  },
  {
    id: 'pagination',
    label: 'Pagination boundaries',
    state: 'blocked',
    evidence: 'No page/cursor or total count exists to test.',
  },
  {
    id: 'scope',
    label: 'ADMIN vs EMPLOYER/WORKER scope',
    state: 'blocked',
    evidence:
      'Generic ADMIN RBAC is tested, but no admin shift route exists to assert ADMIN-only access or cross-employer visibility.',
  },
];

export const SHIFT_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded shift list endpoint with an allow-listed DTO, employer/store context, a stable sort and page/cursor pagination plus total count.',
  'Define status and date-range query parameters with validation, timezone rules and documented inclusivity; reject unknown status values.',
  'Decide and document financial-field exposure (wages, fees, standby bonus) and require purpose-bound, audited access if they are shown.',
  'Add backend tests for 401, 403 (WORKER/EMPLOYER), status filter, date boundaries, combined filters, empty results, pagination edges and employer/store scoping.',
  'Register the verified route in the permission registry, then render the list with loading/error/empty states and re-run the filter, scope and masking tests.',
];

export const SHIFT_UNBLOCK_NOTE =
  'The database already has @@index([status, startTime]), but an index is not an API contract. The list must not be derived by exposing employer routes or by querying the database from the console.';
