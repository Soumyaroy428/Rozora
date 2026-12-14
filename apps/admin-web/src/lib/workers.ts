/**
 * Worker management readiness (CP-92).
 *
 * CP-92 requires an ADMIN worker list with search, filters, pagination and
 * sensitive-field masking. No such API or DTO exists, so this registry records
 * verified blockers instead of inventing a worker dataset.
 *
 * Verified evidence:
 * - The only registered `/api/v1/admin/*` route is `GET /api/v1/admin/ping`
 *   (`server/api/src/routes/me.ts`).
 * - `GET /api/v1/bookings` is `requireRole('WORKER')` and queries
 *   `where: { workerId }` for the caller only (`routes/bookings.ts`,
 *   `services/booking-service.ts`).
 * - `GET /api/v1/me` returns only the authenticated caller.
 * - KYC routes are WORKER/EMPLOYER submissions; there is no ADMIN read.
 * - `GET /api/v1/attendance/selfie-read-url` allows EMPLOYER/ADMIN and signs
 *   any known `attendance-selfies/` key without checking booking involvement or
 *   writing an audit entry (`routes/attendance.ts`, `services/storage-service.ts`).
 * - `@rozora/api-client` exposes only a generic `HttpClient`;
 *   `@rozora/shared-types` defines no worker list DTO.
 * - There is no tenant/organization model; `rbac.test.ts` verifies generic
 *   401/403 and cross-employer store IDOR, not worker-list tenancy.
 */

export type WorkerReadinessState = 'blocked' | 'not-applicable';

export interface WorkerCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: WorkerReadinessState;
  reason: string;
}

export const WORKER_CAPABILITIES: readonly WorkerCapability[] = [
  {
    id: 'records',
    label: 'Worker records',
    requestedBehaviour: 'Display worker records returned by the admin API.',
    state: 'blocked',
    reason:
      'No ADMIN worker list endpoint is registered. The screen makes no list request and renders no worker rows.',
  },
  {
    id: 'search',
    label: 'Search',
    requestedBehaviour: 'Search worker records on the server.',
    state: 'blocked',
    reason:
      'No search query or response contract exists. Client-side search over invented data would misrepresent the backend.',
  },
  {
    id: 'filters',
    label: 'Filters',
    requestedBehaviour: 'Filter workers by KYC status, availability or suspension state.',
    state: 'blocked',
    reason:
      'The database has kycStatus and suspendedUntil, but no ADMIN endpoint accepts filters or returns workers.',
  },
  {
    id: 'pagination',
    label: 'Pagination',
    requestedBehaviour: 'Page through worker records with a stable order and total count.',
    state: 'blocked',
    reason:
      'No page/cursor parameters, ordering contract or total count exists, so pagination cannot be implemented or tested.',
  },
  {
    id: 'masking',
    label: 'Sensitive-field masking',
    requestedBehaviour:
      'Mask or exclude phone and KYC/financial references unless access is allowed.',
    state: 'blocked',
    reason:
      'No worker list DTO exists to apply masking to. The required response policy is documented below but cannot be enforced or tested yet.',
  },
];

export interface WorkerApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const WORKER_API_FACTS: readonly WorkerApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it proves API reachability, not worker access.',
  },
  {
    id: 'worker.bookings',
    route: 'GET /api/v1/bookings',
    guard: "requireRole('WORKER')",
    verifiedIn: 'server/api/src/routes/bookings.ts',
    note: 'Returns the caller’s bookings only (`where: { workerId }`); ADMIN cannot call it and it is not a worker directory.',
  },
  {
    id: 'me',
    route: 'GET /api/v1/me',
    guard: 'authenticated caller',
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'Returns only the authenticated user; there is no list or cross-user read.',
  },
  {
    id: 'kyc.submit',
    route: '/api/v1/kyc/aadhaar/verify, /api/v1/kyc/pan/verify, /api/v1/kyc/upi/penny-drop',
    guard: "requireRole('WORKER', 'EMPLOYER') / requireRole('WORKER')",
    verifiedIn: 'server/api/src/routes/kyc.ts',
    note: 'Self-service KYC submissions only; no ADMIN list, review or document read.',
  },
  {
    id: 'attendance.selfie',
    route: 'GET /api/v1/attendance/selfie-read-url',
    guard: "requireRole('EMPLOYER', 'ADMIN')",
    verifiedIn: 'server/api/src/routes/attendance.ts',
    note: 'Signs any known attendance-selfies/ object key; it does not verify booking involvement and writes no audit entry.',
  },
];

export interface WorkerDataField {
  id: string;
  source: string;
  storedFields: string;
  currentExposure: string;
  requiredHandling: string;
  sensitive: boolean;
}

export const WORKER_DATA_FIELDS: readonly WorkerDataField[] = [
  {
    id: 'identity',
    source: 'User (role = WORKER)',
    storedFields: 'id, fullName, phone, kycStatus, createdAt, updatedAt',
    currentExposure: 'GET /api/v1/me returns only the caller; no ADMIN worker list route.',
    requiredHandling:
      'List candidate fields, but phone must be masked unless full access is explicitly allowed; kycStatus may be shown without evidence.',
    sensitive: true,
  },
  {
    id: 'performance',
    source: 'User (operational)',
    storedFields: 'reliabilityScore, completedShiftsCount, suspendedUntil',
    currentExposure:
      'Written by attendance/dispute flows; no ADMIN worker read route exposes them.',
    requiredHandling:
      'Operational fields; include only with an approved purpose. Suspension state is enforcement data, not public profile data.',
    sensitive: false,
  },
  {
    id: 'kyc.references',
    source: 'User (restricted KYC fields)',
    storedFields: 'aadhaarRefHash, panVerified, upiVpa, eshramUan',
    currentExposure: 'No ADMIN read route. Raw Aadhaar/PAN are not stored in these general tables.',
    requiredHandling:
      'Never return aadhaarRefHash, full UPI IDs or eShram references in a list DTO. PAN is stored only as a boolean; no PAN number exists to display.',
    sensitive: true,
  },
  {
    id: 'evidence',
    source: 'Attendance selfie storage',
    storedFields: 'attendance-selfies/ object keys and signed read URLs',
    currentExposure:
      'ADMIN can request a signed read URL for any known attendance-selfies/ key; no audit is written.',
    requiredHandling:
      'Exclude selfies from the worker list. Require booking-scoped authorization, purpose binding, short expiry and access logging before review evidence is exposed.',
    sensitive: true,
  },
];

export type WorkerPermissionState = 'verified' | 'blocked' | 'not-applicable';

export interface WorkerPermissionCheck {
  id: string;
  label: string;
  state: WorkerPermissionState;
  evidence: string;
}

export const WORKER_PERMISSION_CHECKS: readonly WorkerPermissionCheck[] = [
  {
    id: 'console.gate',
    label: 'Console route protection',
    state: 'verified',
    evidence:
      'AdminShell renders the sign-in gate unless the server confirms role ADMIN; browser-tested unauthenticated and with a non-ADMIN session.',
  },
  {
    id: 'rbac.generic',
    label: 'Generic ADMIN 401/403',
    state: 'verified',
    evidence:
      'rbac.test.ts asserts 401 UNAUTHORIZED without a session and 403 FORBIDDEN for WORKER access to ADMIN routes.',
  },
  {
    id: 'backend.worker.read',
    label: 'Backend worker-list read guard',
    state: 'blocked',
    evidence:
      'No ADMIN worker list route exists, so there is no server-side list permission to test.',
  },
  {
    id: 'dto.masking',
    label: 'List DTO and masking policy',
    state: 'blocked',
    evidence:
      'No worker response DTO exists. Masking cannot be verified until the API defines and enforces the allow-list.',
  },
  {
    id: 'tenant.scope',
    label: 'Tenant scoping',
    state: 'not-applicable',
    evidence:
      'There is no tenant/organization model in the schema or API. The verified isolation test covers cross-employer store ownership, not worker tenancy.',
  },
  {
    id: 'selfie.scope',
    label: 'Attendance evidence access scope',
    state: 'blocked',
    evidence:
      'The selfie read route allows ADMIN for any known attendance-selfies/ key, does not verify booking involvement and writes no audit entry.',
  },
  {
    id: 'read.audit',
    label: 'Sensitive-read audit logging',
    state: 'blocked',
    evidence:
      'KYC and worker reads write no AdminAuditLog entry, and no admin audit-log read route exists (GAP-02).',
  },
];

export interface WorkerTestStatus {
  id: string;
  label: string;
  state: 'pass' | WorkerReadinessState;
  evidence: string;
}

export const WORKER_TEST_STATUS: readonly WorkerTestStatus[] = [
  {
    id: 'admin.access',
    label: 'ADMIN page access',
    state: 'pass',
    evidence: 'Browser-verified: a server-confirmed ADMIN session renders the readiness page.',
  },
  {
    id: 'denied.access',
    label: 'Unauthenticated / non-ADMIN denial',
    state: 'pass',
    evidence:
      'Browser-verified sign-in gate; backend RBAC asserts 403 FORBIDDEN for WORKER access to ADMIN routes.',
  },
  {
    id: 'no.fabrication',
    label: 'No fabricated workers or requests',
    state: 'pass',
    evidence: 'No worker data is rendered and no worker list request is sent.',
  },
  {
    id: 'role.restriction',
    label: 'Worker-list role restriction',
    state: 'blocked',
    evidence:
      'Generic ADMIN RBAC is verified, but no worker list route exists to test WORKER/EMPLOYER denial.',
  },
  {
    id: 'records',
    label: 'Worker list rendering',
    state: 'blocked',
    evidence: 'No ADMIN worker list endpoint or response DTO exists.',
  },
  {
    id: 'search.filter',
    label: 'Search and filters',
    state: 'blocked',
    evidence: 'No query contract or server-side worker data set exists to search or filter.',
  },
  {
    id: 'pagination',
    label: 'Pagination',
    state: 'blocked',
    evidence: 'No page/cursor parameters or total count exists, so pagination is untestable.',
  },
  {
    id: 'masking',
    label: 'Sensitive-field masking',
    state: 'blocked',
    evidence:
      'No worker list payload exists. Required exclusions are documented, but there is nothing to assert against.',
  },
  {
    id: 'tenant',
    label: 'Tenant isolation',
    state: 'not-applicable',
    evidence:
      'No tenant model exists. Cross-employer store IDOR is tested; worker-list tenancy cannot be tested.',
  },
  {
    id: 'empty.state',
    label: 'Empty state',
    state: 'not-applicable',
    evidence: 'Not rendered: an empty result would imply a working endpoint returned zero records.',
  },
];

export const WORKER_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded worker list endpoint with server-side search, KYC/status filters, a stable sort and page/cursor pagination plus total count.',
  'Define an allow-listed list DTO: mask phone, exclude aadhaarRefHash, full UPI/eShram references, KYC documents and selfie evidence; document any field that needs elevated permission.',
  'Fix or scope the attendance selfie read route so access is booking-scoped, purpose-bound and audited before worker evidence is exposed.',
  'Add backend tests for 401, 403 (WORKER/EMPLOYER), search, filters, pagination boundaries, empty results, masking assertions and sensitive-read audit entries.',
  'Register the verified route in this registry, then render the list with loading/error/empty states and re-run the role, masking and audit tests.',
];
