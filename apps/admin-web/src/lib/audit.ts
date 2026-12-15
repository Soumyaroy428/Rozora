/**
 * Admin audit log readiness (CP-104).
 *
 * CP-104 requires actor, action, entity, timestamp and details displayed
 * from the backend, no editing/deleting of audit records, and pagination +
 * access-control tests. No audit read route exists (the GAP-02 blocker cited
 * since CP-96), so this registry records the verified schema, writers,
 * coverage gaps and required contract instead of inventing a log viewer.
 *
 * Verified evidence (code is authoritative):
 * - `AdminAuditLog` (packages/db/prisma/schema.prisma): `id` uuid,
 *   `actorId` VarChar(100) (not a FK), `actorType` enum
 *   ADMIN_USER/MCP_AGENT/SYSTEM_CRON, `action` free VarChar(80) (no enum),
 *   nullable `targetId` VarChar(100), `metadata` Json default `{}`,
 *   `createdAt`. No `updatedAt` and **no index** of any kind.
 * - No audit route is registered; the only `/api/v1/admin/*` route is
 *   `GET /api/v1/admin/ping`. `docs/FRONTEND_API_MAPPING.md` correctly marks
 *   `GET /api/v1/admin/audit-logs` as `MISSING_BACKEND_API`.
 * - Exactly three writers exist, all in AttendanceService transactions and
 *   none writes metadata: BOOKING_COMPLETED (actorId=workerId but
 *   actorType SYSTEM_CRON, target=bookingId), DISPUTE_OPENED
 *   (actorId=raiser but SYSTEM_CRON, target=disputeId), DISPUTE_RESOLVED
 *   (correct ADMIN_USER, target=disputeId). No other service writes audit
 *   rows — shifts, escrow/refunds, settlements, pay-ins, payouts, KYC and
 *   employer/worker verification decisions are all unaudited.
 * - No mutation path exists: `adminAuditLog.update/delete/upsert` have zero
 *   hits in server and packages source, and no route exposes them. The log
 *   is append-only by absence of code, with no DB-level constraint visible
 *   in the Prisma schema.
 * - No test references AdminAuditLog at all: writer row creation, contents
 *   and attribution are asserted nowhere. Pagination is implemented on no
 *   route in the codebase (CP-100), so there is no pagination or
 *   access-control behaviour to test against an endpoint that does not exist.
 */

export type AuditReadinessState = 'blocked';

export interface AuditApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const AUDIT_API_FACTS: readonly AuditApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it returns no audit entries.',
  },
  {
    id: 'audit.logs.absent',
    route: 'GET /api/v1/admin/audit-logs — not registered',
    guard: '— (would require ADMIN)',
    verifiedIn: 'docs/FRONTEND_API_MAPPING.md (correctly MISSING_BACKEND_API)',
    note: 'No audit list, detail, filter or export route exists for any role.',
  },
  {
    id: 'audit.writers',
    route: '— (service only, 3 write sites)',
    guard: 'AttendanceService transactions only',
    verifiedIn: 'server/api/src/services/attendance-service.ts',
    note: 'BOOKING_COMPLETED, DISPUTE_OPENED and DISPUTE_RESOLVED are the only actions ever written; metadata is always the {} default.',
  },
  {
    id: 'audit.mutations',
    route: '— (no mutation path)',
    guard: '—',
    verifiedIn: 'server/api/src + packages/db/src (zero update/delete/upsert hits)',
    note: 'Nothing edits or deletes audit rows; immutability holds by absence of code, not by an enforced contract.',
  },
  {
    id: 'pagination.absent',
    route: '— (no pagination anywhere)',
    guard: '—',
    verifiedIn: 'server/api/src/routes (no take/skip/cursor/limit in non-test files)',
    note: 'CP-100 established this globally: there is no pagination contract to reuse for the audit log.',
  },
];

export interface AuditCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: AuditReadinessState;
  reason: string;
}

export const AUDIT_CAPABILITIES: readonly AuditCapability[] = [
  {
    id: 'log.listing',
    label: 'Log listing',
    requestedBehaviour: 'List entries with actor, action, target entity and timestamp.',
    state: 'blocked',
    reason:
      'No audit read route exists. Rows are written (attendance only) but unreachable over HTTP.',
  },
  {
    id: 'entry.details',
    label: 'Entry details',
    requestedBehaviour: 'Show the details/metadata returned by the backend for an entry.',
    state: 'blocked',
    reason:
      'The metadata column exists but every writer leaves the {} default — there are no details to display even if a route existed.',
  },
  {
    id: 'filters',
    label: 'Filters',
    requestedBehaviour: 'Filter by actor, actorType, action, target and date range.',
    state: 'blocked',
    reason:
      'No filter param or index exists (the model has no @@index). A client-side filter over an invented list would fabricate semantics.',
  },
  {
    id: 'pagination',
    label: 'Pagination',
    requestedBehaviour: 'Page through the log with a stable order and total/cursor contract.',
    state: 'blocked',
    reason:
      'No pagination contract exists on any route, and the audit table has no ordering index.',
  },
  {
    id: 'immutable.view',
    label: 'Verifiable immutability',
    requestedBehaviour: 'Prove records cannot be edited or deleted from the admin surface.',
    state: 'blocked',
    reason:
      'Satisfied by absence (no mutation code, no updatedAt) but unverifiable in-product: with no read route there is no surface on which to demonstrate or test it.',
  },
];

export interface AuditSchemaField {
  id: string;
  field: string;
  type: string;
  exposure: string;
}

export const AUDIT_SCHEMA_FIELDS: readonly AuditSchemaField[] = [
  {
    id: 'id',
    field: 'id',
    type: 'Uuid (PK)',
    exposure: 'Display candidate as opaque row identifier.',
  },
  {
    id: 'actor',
    field: 'actorId',
    type: 'VarChar(100), not a FK',
    exposure:
      'Display candidate; resolves to a user only if the ID matches one — MCP_AGENT ids would not.',
  },
  {
    id: 'actor.type',
    field: 'actorType',
    type: 'Enum ADMIN_USER | MCP_AGENT | SYSTEM_CRON',
    exposure:
      'Display candidate, but currently misleading: worker/raiser actions are stamped SYSTEM_CRON.',
  },
  {
    id: 'action',
    field: 'action',
    type: 'VarChar(80), free string (no enum)',
    exposure: 'Display candidate; only 3 values are ever written today.',
  },
  {
    id: 'target',
    field: 'targetId',
    type: 'VarChar(100), nullable',
    exposure:
      'Display candidate (booking/dispute ID); entity type must come from action semantics, not the row.',
  },
  {
    id: 'metadata',
    field: 'metadata',
    type: 'Json, default {}',
    exposure: 'Details candidate — but every writer omits it, so it is always empty today.',
  },
  {
    id: 'created',
    field: 'createdAt',
    type: 'Timestamptz',
    exposure:
      'Display candidate with explicit timezone; the natural pagination/sort key once indexed.',
  },
];

export interface WrittenActionFact {
  id: string;
  action: string;
  actor: string;
  actorType: string;
  target: string;
  metadata: string;
  attribution: string;
}

export const WRITTEN_ACTIONS: readonly WrittenActionFact[] = [
  {
    id: 'booking.completed',
    action: 'BOOKING_COMPLETED',
    actor: 'workerId (the checked-out worker)',
    actorType: 'SYSTEM_CRON',
    target: 'bookingId',
    metadata: '{} (default — never written)',
    attribution:
      'Wrong: a human worker action recorded as a cron job; no from/to state or wage outcome stored.',
  },
  {
    id: 'dispute.opened',
    action: 'DISPUTE_OPENED',
    actor: 'userId (worker or employer raiser)',
    actorType: 'SYSTEM_CRON',
    target: 'dispute.id',
    metadata: '{} (default — reason not copied into the audit row)',
    attribution:
      'Wrong type for a human raiser; the dispute reason lives only on the ShiftDispute row.',
  },
  {
    id: 'dispute.resolved',
    action: 'DISPUTE_RESOLVED',
    actor: 'adminId (service parameter)',
    actorType: 'ADMIN_USER',
    target: 'disputeId',
    metadata: '{} (default — decision and penaltyPoints not recorded)',
    attribution:
      'Correct type, but the resolution outcome and penalty are not reconstructable from the trail (CP-98).',
  },
];

export interface AuditCoverageGap {
  id: string;
  domain: string;
  currentState: string;
  required: string;
}

export const AUDIT_COVERAGE_GAPS: readonly AuditCoverageGap[] = [
  {
    id: 'money',
    domain: 'Money movements (escrow, refunds, settlements, pay-ins, payouts)',
    currentState:
      'No audit rows. Ledger transactions carry references, but who/what triggered them is not audited (CP-99/CP-102).',
    required:
      'Audit row in the same transaction as each commit, with amount, reference and idempotency outcome in metadata.',
  },
  {
    id: 'shifts',
    domain: 'Shift lifecycle (publish/edit/cancel, booking claim/cancel)',
    currentState: 'No audit rows; shift transitions leave no actor trail (CP-96).',
    required:
      'Transition audit entries (actor, from/to state, reason) written with each lifecycle change.',
  },
  {
    id: 'identity',
    domain: 'KYC + employer/worker verification decisions',
    currentState:
      'No audit rows for submissions, reviews or decisions (CP-90–94 readiness pages document the same gap).',
    required: 'Decision audit entries with reviewer, outcome and reason code.',
  },
  {
    id: 'sensitive.reads',
    domain: 'Sensitive reads (selfie read URLs, KYC document access)',
    currentState:
      'No audit rows — the selfie read route signs any known key with no log (CP-97/CP-98 known gap).',
    required: 'Access audit entries (actor, object key, purpose) for every sensitive read.',
  },
  {
    id: 'admin.session',
    domain: 'Admin authentication/session events',
    currentState: 'No audit rows for admin sign-in, token refresh or role denials.',
    required: 'Auth-event audit entries so access-control testing has a verifiable trail.',
  },
];

export type AuditTestState = 'covered' | 'untested' | AuditReadinessState;

export interface AuditTestCheck {
  id: string;
  scenario: string;
  state: AuditTestState;
  evidence: string;
}

export const AUDIT_TEST_CHECKS: readonly AuditTestCheck[] = [
  {
    id: 'writer.rows',
    scenario: 'Audit row created for booking/dispute actions',
    state: 'untested',
    evidence:
      'No test references AdminAuditLog; the three writer sites are exercised only indirectly via lifecycle assertions.',
  },
  {
    id: 'metadata.contents',
    scenario: 'Metadata contents (decision, penalty, reason, amounts)',
    state: 'untested',
    evidence:
      'All writers omit metadata ({} default), so there is nothing to assert — and no test tries.',
  },
  {
    id: 'attribution',
    scenario: 'Actor/actorType correctness per action',
    state: 'untested',
    evidence:
      'BOOKING_COMPLETED and DISPUTE_OPENED stamp SYSTEM_CRON for human actors; no test pins the (wrong) values.',
  },
  {
    id: 'pagination',
    scenario: 'Pagination (empty, first/next/last page, stable order)',
    state: 'blocked',
    evidence:
      'No audit endpoint and no pagination contract anywhere (CP-100); the model also lacks any index.',
  },
  {
    id: 'access.controls',
    scenario: '401 unauthenticated / 403 non-ADMIN on the log endpoint',
    state: 'blocked',
    evidence:
      'No endpoint exists to guard. Generic ADMIN 403 behaviour is tested elsewhere but proves nothing about audit reads.',
  },
  {
    id: 'filters',
    scenario: 'Filters by actor/action/target/date',
    state: 'blocked',
    evidence: 'No filter contract or index exists.',
  },
  {
    id: 'immutability',
    scenario: 'Edit/delete attempts are impossible (404/405/no route)',
    state: 'blocked',
    evidence:
      'Verified by code search (zero mutation paths), but with no read surface there is nothing to assert against over HTTP.',
  },
];

export interface AuditTestStatus {
  id: string;
  label: string;
  state: 'pass' | AuditReadinessState;
  evidence: string;
}

export const AUDIT_TEST_STATUS: readonly AuditTestStatus[] = [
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
    label: 'No fabricated entries or requests',
    state: 'pass',
    evidence: 'No audit row, actor or detail is rendered and no audit request is sent.',
  },
  {
    id: 'no.mutation.controls',
    label: 'No edit/delete controls',
    state: 'pass',
    evidence:
      'The page renders no action control; and no mutation route or code path exists server-side.',
  },
  {
    id: 'listing',
    label: 'Log listing rendering',
    state: 'blocked',
    evidence: 'No audit read route exists.',
  },
  {
    id: 'details',
    label: 'Entry detail rendering',
    state: 'blocked',
    evidence: 'Metadata is always {} today; no detail payload exists.',
  },
  {
    id: 'pagination',
    label: 'Pagination behaviour',
    state: 'blocked',
    evidence: 'No contract or index; nothing to page.',
  },
  {
    id: 'access.controls',
    label: 'Access-control verification on the endpoint',
    state: 'blocked',
    evidence: 'No endpoint to guard or probe with 401/403.',
  },
];

export const AUDIT_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded audit read endpoint (list + filters) with an allow-listed DTO: id, actorId, actorType, action, targetId, metadata, createdAt — server timestamps rendered with explicit timezone.',
  'Define the pagination contract (cursor preferred for append-only logs) with stable createdAt ordering, and add supporting indexes (createdAt desc, plus action/actor columns if filtered).',
  'Fix writer fidelity: correct actorType for human actors, and populate metadata at write time (from/to state, decision, penalty, amount, reason, idempotency key) in the same transaction.',
  'Extend coverage to money movements, shift lifecycle, KYC/verification decisions, sensitive reads and admin auth events — an audit log of only attendance disputes is not an audit log.',
  'Keep the surface append-only: no update/delete routes, and consider DB-level protection (e.g. revoke UPDATE/DELETE or a trigger) beyond the current absence-of-code guarantee.',
  'Add backend tests: 401/403 access controls, pagination (empty/first/next/last, stable order), filters, metadata contents, attribution correctness and immutability probes; then register the route and render with loading/error/empty states.',
];
