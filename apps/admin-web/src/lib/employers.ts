/**
 * Employer management readiness (CP-89).
 *
 * CP-89 requires an ADMIN employer list with search, filters and pagination.
 * No such API exists in the verified backend, so this registry records the
 * blockers instead of inventing an endpoint, DTO or dataset.
 *
 * Verified evidence:
 * - The only registered ADMIN route is `GET /api/v1/admin/ping`
 *   (`server/api/src/routes/me.ts`).
 * - Employer store/shift/wallet routes are guarded by `requireRole('EMPLOYER')`
 *   and are owner-scoped (`routes/stores.ts`, `routes/shifts.ts`, `routes/wallet.ts`).
 * - KYC submission routes allow WORKER/EMPLOYER only; there is no ADMIN read.
 * - `@rozora/api-client` exposes only a generic `HttpClient`; it has no employer
 *   list/search method, and `@rozora/shared-types` defines no employer DTO.
 * - `packages/db/prisma/schema.prisma` stores employer identity on `User`
 *   (role/phone/fullName/kycStatus) and business details on `Store`
 *   (employerId/name/addressLine/gstin), but database access is not an API.
 */

export type ReadinessState = 'blocked' | 'not-applicable';

export interface EmployerCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: ReadinessState;
  reason: string;
}

export const EMPLOYER_CAPABILITIES: readonly EmployerCapability[] = [
  {
    id: 'records',
    label: 'Employer records',
    requestedBehaviour: 'Display employer records returned by the admin API.',
    state: 'blocked',
    reason:
      'No ADMIN employer list endpoint is registered. The screen makes no list request and renders no rows.',
  },
  {
    id: 'search',
    label: 'Search',
    requestedBehaviour: 'Search employer records on the server.',
    state: 'blocked',
    reason:
      'No search query contract exists. Filtering fabricated client-side data is not an acceptable substitute.',
  },
  {
    id: 'kyc-filter',
    label: 'KYC status filter',
    requestedBehaviour: 'Filter employers by PENDING / VERIFIED / REJECTED.',
    state: 'blocked',
    reason:
      'The KycStatus enum exists in the database, but no ADMIN endpoint accepts a KYC filter or returns employers.',
  },
  {
    id: 'pagination',
    label: 'Pagination',
    requestedBehaviour: 'Page through employer records with a stable order and total count.',
    state: 'blocked',
    reason:
      'No page/cursor parameters, ordering contract or total count exists, so pagination cannot be implemented or tested.',
  },
];

export interface EmployerApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const EMPLOYER_API_FACTS: readonly EmployerApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered ADMIN route; it proves API reachability, not employer access.',
  },
  {
    id: 'employer.stores',
    route: '/api/v1/employer/stores',
    guard: "requireRole('EMPLOYER')",
    verifiedIn: 'server/api/src/routes/stores.ts',
    note: 'Owner-scoped store CRUD. ADMIN is not an allowed role on these routes.',
  },
  {
    id: 'employer.shifts',
    route: '/api/v1/employer/shifts',
    guard: "requireRole('EMPLOYER')",
    verifiedIn: 'server/api/src/routes/shifts.ts',
    note: 'Employer-owned shift list/creation; no cross-employer ADMIN list.',
  },
  {
    id: 'kyc.submit',
    route: '/api/v1/kyc/aadhaar/verify, /api/v1/kyc/pan/verify',
    guard: "requireRole('WORKER', 'EMPLOYER')",
    verifiedIn: 'server/api/src/routes/kyc.ts',
    note: 'Submission/verification routes only; no ADMIN KYC review or employer read endpoint.',
  },
];

export interface EmployerDataField {
  id: string;
  source: string;
  storedFields: string;
  currentExposure: string;
  sensitive: boolean;
}

export const EMPLOYER_DATA_FIELDS: readonly EmployerDataField[] = [
  {
    id: 'user',
    source: 'User (role = EMPLOYER)',
    storedFields: 'id, fullName, phone, kycStatus, createdAt, updatedAt',
    currentExposure: 'GET /api/v1/me returns only the caller; no employer list route.',
    sensitive: false,
  },
  {
    id: 'store',
    source: 'Store',
    storedFields: 'employerId, hubSlug, name, addressLine, gstin, geofenceRadiusM, createdAt',
    currentExposure: 'EMPLOYER-only owner routes under /api/v1/employer/stores.',
    sensitive: false,
  },
  {
    id: 'restricted',
    source: 'User (restricted KYC fields)',
    storedFields: 'aadhaarRefHash, panVerified, upiVpa, KYC decision state',
    currentExposure:
      'No ADMIN read route. Must not appear in a list payload without approved access.',
    sensitive: true,
  },
];

export type PermissionCheckState = 'verified' | 'blocked';

export interface EmployerPermissionCheck {
  id: string;
  label: string;
  state: PermissionCheckState;
  evidence: string;
}

export const EMPLOYER_PERMISSION_CHECKS: readonly EmployerPermissionCheck[] = [
  {
    id: 'console.gate',
    label: 'Console route protection',
    state: 'verified',
    evidence:
      'AdminShell renders the sign-in gate unless the server confirms role ADMIN; browser-tested unauthenticated and with a non-ADMIN session.',
  },
  {
    id: 'backend.employer.read',
    label: 'Backend employer read guard',
    state: 'blocked',
    evidence: 'No employer list route exists, so there is no server-side read permission to test.',
  },
  {
    id: 'session.401',
    label: '401 session expiry',
    state: 'verified',
    evidence: 'adminRequest refreshes once and then redirects to sign-in; verified in CP-83/CP-84.',
  },
  {
    id: 'permission.403',
    label: '403 permission denial',
    state: 'verified',
    evidence:
      'rbac.test.ts: WORKER -> /api/v1/admin/ping returns 403 FORBIDDEN; 403 never triggers re-authentication.',
  },
];

export interface EmployerTestStatus {
  id: string;
  label: string;
  state: 'pass' | ReadinessState;
  evidence: string;
}

export const EMPLOYER_TEST_STATUS: readonly EmployerTestStatus[] = [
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
      'Browser-verified sign-in gate; backend RBAC test asserts 403 FORBIDDEN for WORKER access to ADMIN routes.',
  },
  {
    id: 'no.fabrication',
    label: 'No fabricated records or requests',
    state: 'pass',
    evidence: 'No employer data is rendered and no employer list request is sent.',
  },
  {
    id: 'records',
    label: 'Employer list rendering',
    state: 'blocked',
    evidence: 'No ADMIN employer list endpoint or response DTO exists.',
  },
  {
    id: 'search.filter',
    label: 'Search and KYC filter',
    state: 'blocked',
    evidence: 'No query contract exists; there is no server-side data set to search or filter.',
  },
  {
    id: 'pagination',
    label: 'Pagination',
    state: 'blocked',
    evidence: 'No page/cursor parameters or total count exists, so pagination is untestable.',
  },
  {
    id: 'empty.state',
    label: 'Empty state',
    state: 'not-applicable',
    evidence: 'Not rendered: an empty result would imply a working endpoint returned zero records.',
  },
];

export const EMPLOYER_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded employer list endpoint with server-side search, a KYC-status filter, a stable sort and page/cursor pagination plus total count.',
  'Define the allowed list DTO (for example identity and business summary only) and exclude Aadhaar/PAN/UPI references, KYC evidence, tokens and other restricted fields.',
  'Add backend tests for 401, 403 (WORKER/EMPLOYER), search, filter, pagination boundaries and empty results before the screen consumes it.',
  "Register the verified endpoint in this page's registry, then render the table, loading, error, empty and pagination states and re-run the permission tests.",
];
