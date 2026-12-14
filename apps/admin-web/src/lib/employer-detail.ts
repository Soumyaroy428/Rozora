/**
 * Employer detail readiness (CP-90).
 *
 * CP-90 requires allowed business details, documents and status history for an
 * employer. No ADMIN employer detail endpoint exists, so nothing can be
 * fetched or rendered. This registry records the verified blockers and the
 * controls required before the detail screen can hold real data.
 *
 * Verified evidence:
 * - The only registered ADMIN route is `GET /api/v1/admin/ping`
 *   (`server/api/src/routes/me.ts`).
 * - `docs/FRONTEND_GAPS_AND_DECISIONS.md` GAP-02 lists missing read APIs,
 *   including `GET /admin/audit-logs`, and marks the gap `BLOCKED`.
 * - There is no employer-document model or upload/read route.
 *   `StorageService.createSignedReadUrl` accepts only `attendance-selfies/`
 *   object keys (`server/api/src/services/storage-service.ts`).
 * - `User.kycStatus` is a single current enum value; no status-history table
 *   or route exists.
 * - `AdminAuditLog` exists in `packages/db/prisma/schema.prisma`, but the only
 *   writes are in `AttendanceService` for booking/dispute actions. There is no
 *   audit write for reads and no route to read audit entries.
 * - `PRIVACY_AND_DATA_GOVERNANCE.md` classifies KYC metadata, government-ID
 *   references, PAN status, UPI details and selfie evidence as restricted and
 *   requires access logging for sensitive records.
 */

export type DetailReadinessState = 'blocked' | 'not-applicable';

export interface EmployerDetailSection {
  id: string;
  label: string;
  requirement: string;
  state: DetailReadinessState;
  evidence: string;
}

export const EMPLOYER_DETAIL_SECTIONS: readonly EmployerDetailSection[] = [
  {
    id: 'business.details',
    label: 'Allowed business details',
    requirement:
      'An ADMIN-guarded employer detail DTO exposing only the reviewed identity and business summary fields.',
    state: 'blocked',
    evidence:
      'No ADMIN employer detail route is registered. Employer store routes are requireRole(EMPLOYER) and owner-scoped; /api/v1/me returns only the caller.',
  },
  {
    id: 'documents',
    label: 'Documents',
    requirement:
      'A document metadata/list route and purpose-bound, short-lived signed read URLs for approved employer documents.',
    state: 'blocked',
    evidence:
      'No employer document table, upload route or metadata route exists. The only storage read route is for attendance selfies and restricts object keys to attendance-selfies/.',
  },
  {
    id: 'status.history',
    label: 'Status history',
    requirement:
      'A read route returning real employer KYC/verification transitions with actor, timestamp and reason.',
    state: 'blocked',
    evidence:
      'User.kycStatus is a single current value with no history table. GAP-02 lists GET /admin/audit-logs as missing and BLOCKED; no employer status-history route exists.',
  },
];

export type FieldClassification = 'business' | 'restricted';

export interface EmployerDetailField {
  id: string;
  field: string;
  source: string;
  classification: FieldClassification;
  policy: string;
}

export const EMPLOYER_DETAIL_FIELDS: readonly EmployerDetailField[] = [
  {
    id: 'identity',
    field: 'fullName, phone, kycStatus, createdAt',
    source: 'User (EMPLOYER)',
    classification: 'business',
    policy: 'Candidate summary fields, but no approved ADMIN detail DTO returns them.',
  },
  {
    id: 'business',
    field: 'name, hubSlug, addressLine, gstin, geofenceRadiusM, createdAt',
    source: 'Store',
    classification: 'business',
    policy: 'Available only through EMPLOYER owner routes; not readable by ADMIN today.',
  },
  {
    id: 'totp',
    field: 'totpSecret',
    source: 'Store',
    classification: 'restricted',
    policy: 'QR verification secret. Excluded from StoreDto and must never appear in an admin DTO.',
  },
  {
    id: 'kyc.references',
    field: 'aadhaarRefHash, panVerified, upiVpa',
    source: 'User',
    classification: 'restricted',
    policy:
      'Identity/financial references require restricted access; never expose raw Aadhaar, PAN or full UPI IDs.',
  },
  {
    id: 'invoice.pdf',
    field: 'pdfObjectKey',
    source: 'GstInvoice',
    classification: 'restricted',
    policy:
      'Private billing document key; no read route exists. Never expose a storage key or public URL.',
  },
];

export type DetailControlState = 'verified' | 'blocked' | 'not-applicable';

export interface EmployerDetailControl {
  id: string;
  label: string;
  state: DetailControlState;
  evidence: string;
}

export const EMPLOYER_DETAIL_CONTROLS: readonly EmployerDetailControl[] = [
  {
    id: 'console.gate',
    label: 'ADMIN console gate',
    state: 'verified',
    evidence:
      'AdminShell requires a server-confirmed ADMIN session; browser-tested unauthenticated and non-ADMIN access.',
  },
  {
    id: 'backend.guard',
    label: 'Backend detail/document/history guards',
    state: 'blocked',
    evidence: 'No such routes exist, so there is no server guard to exercise.',
  },
  {
    id: 'field.redaction',
    label: 'Field-level redaction and DTO allow-list',
    state: 'blocked',
    evidence:
      'No employer DTO exists. The required policy is to exclude totpSecret, aadhaarRefHash, PAN/UPI references, KYC evidence and tokens.',
  },
  {
    id: 'document.scope',
    label: 'Short-lived, purpose-bound document URLs',
    state: 'blocked',
    evidence:
      'StorageService signs 300s read URLs, but only for attendance-selfies/ keys. No employer document route exists.',
  },
  {
    id: 'read.audit',
    label: 'Audit logging for sensitive reads',
    state: 'blocked',
    evidence:
      'AdminAuditLog has no read-route writes and no admin audit read API. PRIVACY_AND_DATA_GOVERNANCE.md requires access logging for sensitive records.',
  },
  {
    id: 'permission.403',
    label: '403 permission denial',
    state: 'verified',
    evidence:
      'rbac.test.ts asserts 403 FORBIDDEN for WORKER access to ADMIN routes; 403 never triggers re-authentication.',
  },
];

export interface EmployerDetailTestStatus {
  id: string;
  label: string;
  state: 'pass' | DetailReadinessState;
  evidence: string;
}

export const EMPLOYER_DETAIL_TEST_STATUS: readonly EmployerDetailTestStatus[] = [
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
    evidence: 'Browser-verified sign-in gate; backend RBAC test asserts 403 for non-ADMIN roles.',
  },
  {
    id: 'id.shape',
    label: 'Employer ID shape check',
    state: 'pass',
    evidence:
      'The route labels UUID-shaped and malformed segments without claiming the employer exists.',
  },
  {
    id: 'no.fabrication',
    label: 'No fabricated detail or API request',
    state: 'pass',
    evidence:
      'No employer detail, document, history or audit request is sent; no field values are rendered.',
  },
  {
    id: 'business.details',
    label: 'Business details rendering',
    state: 'blocked',
    evidence: 'No ADMIN employer detail endpoint or DTO exists.',
  },
  {
    id: 'documents',
    label: 'Document listing and viewing',
    state: 'blocked',
    evidence: 'No employer document route, metadata or approved object-key namespace exists.',
  },
  {
    id: 'status.history',
    label: 'Status history rendering',
    state: 'blocked',
    evidence: 'No status-history source/read route exists; kycStatus is only the current value.',
  },
  {
    id: 'sensitive.access',
    label: 'Sensitive-data access and redaction',
    state: 'blocked',
    evidence: 'No sensitive payload exists to test; required redaction rules are documented above.',
  },
  {
    id: 'audit.logging',
    label: 'Sensitive-read audit logging',
    state: 'blocked',
    evidence: 'No read route writes an audit entry and there is no audit read endpoint.',
  },
];

export const EMPLOYER_DETAIL_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded employer detail endpoint with an allow-listed DTO (business summary only) and explicit exclusion of totpSecret, Aadhaar/PAN/UPI references, tokens and KYC evidence.',
  'Add a document metadata/list endpoint plus short-lived signed read URLs scoped to approved employer-document object keys; never reuse attendance-selfie storage or expose storage keys.',
  'Add a status-history source and read endpoint (including KYC transitions, actor, reason and timestamp) and an ADMIN audit-log read endpoint; write an audit entry for every sensitive detail/document read.',
  'Add backend tests for 401, 403 (WORKER/EMPLOYER), redaction, document URL scope/expiry, audit writes, empty history and missing records.',
  'Register the verified routes in this detail registry, then render business details, documents and history with loading/error/empty states and re-run the access tests.',
];

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Shape check only; there is no API to verify that the employer exists. */
export function isEmployerIdShape(value: string): boolean {
  return UUID_SHAPE.test(value);
}
