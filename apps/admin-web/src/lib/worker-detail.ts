/**
 * Worker profile and KYC review readiness (CP-93).
 *
 * CP-93 requires document status and review evidence, with documents hidden
 * from unauthorized roles and signed URL/expiry tests where used.
 *
 * Verified evidence:
 * - No ADMIN worker detail route exists. The only `/api/v1/admin/*` route is
 *   `GET /api/v1/admin/ping` (`server/api/src/routes/me.ts`).
 * - There is no KYC document model, table, upload route or document read route.
 *   `User` stores only `kycStatus`, `aadhaarRefHash`, `panVerified`, `upiVpa`
 *   and `eshramUan`; raw Aadhaar/PAN are not stored
 *   (`packages/db/prisma/schema.prisma`).
 * - There is no review-evidence table, per-step timestamps or status history.
 *   `KycService` writes no `AdminAuditLog` entry.
 * - `StorageService` signs HMAC-SHA256 URLs: read TTL 300s, upload TTL 120s;
 *   only `attendance-selfies/` keys are accepted. `verifySignedToken` rejects
 *   expired or tampered tokens (`storage-service.ts`, `storage-service.test.ts`).
 * - `GET /api/v1/attendance/selfie-read-url` allows EMPLOYER/ADMIN but lets an
 *   ADMIN sign any known `attendance-selfies/` key without booking ownership or
 *   an audit entry (`routes/attendance.ts`).
 * - KYC routes are WORKER/EMPLOYER submissions; there is no admin document or
 *   signed-URL route (`routes/kyc.ts`).
 */

export type WorkerReviewState = 'blocked';

export interface WorkerReviewSection {
  id: string;
  label: string;
  requirement: string;
  state: WorkerReviewState;
  evidence: string;
}

export const WORKER_REVIEW_SECTIONS: readonly WorkerReviewSection[] = [
  {
    id: 'profile',
    label: 'Worker profile',
    requirement:
      'An ADMIN-guarded worker detail DTO returning the reviewed identity and operational summary fields.',
    state: 'blocked',
    evidence:
      'No ADMIN worker detail route exists. GET /api/v1/me returns only the caller; GET /api/v1/bookings is WORKER-only and self-scoped.',
  },
  {
    id: 'document.status',
    label: 'Document status',
    requirement:
      'A detail response that reports KYC document/verification status without exposing restricted references.',
    state: 'blocked',
    evidence:
      'No admin read route returns kycStatus, aadhaarRefHash, panVerified or upiVpa. No KYC document record exists beyond these User flags.',
  },
  {
    id: 'review.evidence',
    label: 'Review evidence',
    requirement:
      'A source of review evidence (document metadata and/or attendance evidence) with actor, timestamp, purpose and access logging.',
    state: 'blocked',
    evidence:
      'No review-evidence table or route exists. There is no KYC document storage namespace, status history or admin audit-log read.',
  },
];

export type WorkerFieldClassification = 'identity' | 'operational' | 'restricted' | 'evidence';

export interface WorkerDetailField {
  id: string;
  field: string;
  source: string;
  classification: WorkerFieldClassification;
  policy: string;
}

export const WORKER_DETAIL_FIELDS: readonly WorkerDetailField[] = [
  {
    id: 'identity',
    field: 'fullName, phone, kycStatus, createdAt, updatedAt',
    source: 'User',
    classification: 'identity',
    policy:
      'Profile summary candidates, but no ADMIN worker detail DTO returns them. Phone must be masked unless full access is explicitly allowed.',
  },
  {
    id: 'operational',
    field: 'reliabilityScore, completedShiftsCount, suspendedUntil',
    source: 'User',
    classification: 'operational',
    policy:
      'Operational/enforcement fields. Include only with an approved purpose; suspension state is not public profile data.',
  },
  {
    id: 'kyc.references',
    field: 'aadhaarRefHash, panVerified, upiVpa, eshramUan',
    source: 'User',
    classification: 'restricted',
    policy:
      'Never return the hash, full UPI ID or eShram reference. PAN is only a boolean; no PAN number exists. KYC metadata requires restricted access and logging.',
  },
  {
    id: 'attendance.evidence',
    field: 'checkInSelfieKey, checkInAt, checkInLocation, checkInDistanceM',
    source: 'ShiftBooking',
    classification: 'evidence',
    policy:
      'Attendance evidence is separate from KYC evidence. Selfies require booking-scoped, purpose-bound, short-lived URLs and access logging; precise coordinates are restricted.',
  },
];

export interface WorkerDocumentFact {
  id: string;
  statement: string;
  evidence: string;
}

export const WORKER_DOCUMENT_FACTS: readonly WorkerDocumentFact[] = [
  {
    id: 'no.document.model',
    statement: 'No KYC document table, file namespace or document metadata route exists.',
    evidence:
      'Schema has no KYC document model. The only storage namespace is attendance-selfies/ for attendance evidence.',
  },
  {
    id: 'status.flags.only',
    statement: 'KYC state exists only as current User flags, not document records.',
    evidence:
      'User.kycStatus is PENDING/VERIFIED/REJECTED; aadhaarRefHash is a dedupe hash; panVerified is a boolean; upiVpa is a financial reference.',
  },
  {
    id: 'no.history',
    statement: 'No per-step review evidence, status history or reviewer attribution exists.',
    evidence:
      'There is no history table and KYC changes write no AdminAuditLog entry. User.updatedAt is not a review history.',
  },
  {
    id: 'no.admin.read',
    statement: 'No ADMIN route returns worker KYC status or evidence.',
    evidence:
      'KYC routes are WORKER/EMPLOYER submissions; the only /api/v1/admin/* route is admin ping.',
  },
];

export type SignedUrlCheckState = 'verified' | 'blocked';

export interface SignedUrlCheck {
  id: string;
  control: string;
  state: SignedUrlCheckState;
  evidence: string;
}

export const SIGNED_URL_CHECKS: readonly SignedUrlCheck[] = [
  {
    id: 'expiry',
    control: 'Signed URL expiry',
    state: 'verified',
    evidence:
      'Read URLs default to 300s and upload URLs to 120s. storage-service.test.ts asserts an expired token throws SIGNED_URL_EXPIRED.',
  },
  {
    id: 'tamper',
    control: 'Signature tamper rejection',
    state: 'verified',
    evidence:
      'HMAC-SHA256 covers method, object key and expiry; storage-service.test.ts asserts a modified signature is rejected.',
  },
  {
    id: 'namespace',
    control: 'Object-key namespace restriction',
    state: 'verified',
    evidence:
      'createSignedReadUrl rejects any key outside attendance-selfies/ with INVALID_OBJECT_KEY.',
  },
  {
    id: 'role.denial',
    control: 'Role denial on existing attendance routes',
    state: 'verified',
    evidence:
      'storage-service.test.ts asserts EMPLOYER gets 403 on selfie upload and WORKER gets 403 on selfie read.',
  },
  {
    id: 'kyc.document.url',
    control: 'KYC document signed URLs',
    state: 'blocked',
    evidence:
      'No KYC document route or storage namespace exists, so no KYC document URL can be issued or expiry-tested.',
  },
  {
    id: 'purpose.ownership',
    control: 'Booking ownership and purpose binding',
    state: 'blocked',
    evidence:
      'The selfie read route signs any known attendance-selfies/ key for ADMIN without checking booking involvement or purpose.',
  },
  {
    id: 'audit',
    control: 'Signed-URL access audit',
    state: 'blocked',
    evidence:
      'Issuing a signed URL writes no audit entry, and no admin audit-log read route exists (GAP-02).',
  },
];

export interface WorkerDetailTestStatus {
  id: string;
  label: string;
  state: 'pass' | WorkerReviewState;
  evidence: string;
}

export const WORKER_DETAIL_TEST_STATUS: readonly WorkerDetailTestStatus[] = [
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
    evidence:
      'The route labels UUID-shaped and malformed segments without claiming the worker exists.',
  },
  {
    id: 'no.fabrication',
    label: 'No fabricated profile, evidence or API request',
    state: 'pass',
    evidence:
      'No worker detail, document, evidence or signed-URL request is sent; no field values are rendered.',
  },
  {
    id: 'profile',
    label: 'Worker profile rendering',
    state: 'blocked',
    evidence: 'No ADMIN worker detail endpoint or response DTO exists.',
  },
  {
    id: 'document.status',
    label: 'Document status rendering',
    state: 'blocked',
    evidence: 'No KYC document record or admin read route exists.',
  },
  {
    id: 'review.evidence',
    label: 'Review evidence rendering',
    state: 'blocked',
    evidence: 'No evidence source, status history or reviewer attribution exists.',
  },
  {
    id: 'kyc.url',
    label: 'KYC document signed URL',
    state: 'blocked',
    evidence: 'No KYC document namespace or route exists to issue or test a URL.',
  },
  {
    id: 'url.expiry',
    label: 'Signed URL expiry (existing attendance storage)',
    state: 'pass',
    evidence:
      'Service tests assert expired and tampered tokens are rejected; this covers attendance selfies, not KYC documents.',
  },
  {
    id: 'unauthorized.docs',
    label: 'Unauthorized KYC document access',
    state: 'blocked',
    evidence:
      'No KYC document route exists. The existing selfie read route has no booking ownership check for ADMIN.',
  },
  {
    id: 'audit',
    label: 'Sensitive document access audit',
    state: 'blocked',
    evidence: 'No document read exists to audit; no audit read route exists either.',
  },
];

export const WORKER_DETAIL_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded worker detail endpoint with an allow-listed profile/KYC-status DTO; mask phone and exclude Aadhaar/PAN/UPI/eShram references.',
  'Add a KYC document model, upload/read routes and review-evidence history with actor, timestamp, reason and status; keep raw government IDs out of general tables.',
  'Issue purpose-bound, short-lived signed URLs only for approved KYC documents, enforce booking/worker scope, and write an audit entry for every sensitive read.',
  'Fix or scope the existing attendance selfie read route so ADMIN access is booking-scoped and audited before attendance evidence is shown.',
  'Add backend tests for 401, 403 (WORKER/EMPLOYER), missing worker, masking, unauthorized document access, expired/tampered URLs, review history and audit writes.',
  'Register the verified routes in this registry, then render profile, document status and review evidence with loading/error/empty states.',
];

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Shape check only; there is no API to verify that the worker exists. */
export function isWorkerIdShape(value: string): boolean {
  return UUID_SHAPE.test(value);
}
