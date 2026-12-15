/**
 * Admin user and role management readiness (CP-107).
 *
 * CP-107 says implement only if the backend supports it, prevent privilege
 * escalation and self-lockout, and test the role matrix and audit logging.
 * The backend supports none of it — roles are immutable via API — so this
 * registry documents the verified model and the guardrails any future
 * endpoint must implement before a UI may exist.
 *
 * Verified evidence (code is authoritative):
 * - `UserRole` = WORKER | EMPLOYER | ADMIN. Roles are assigned at exactly
 *   two places: OTP signup (`sendOtp(phone, role: 'WORKER' | 'EMPLOYER')` —
 *   ADMIN is excluded by the type) and seed provisioning
 *   (`packages/db/prisma/seed.ts` creates the fixture ADMIN). No
 *   `user.update` in server source touches `role` (updates cover
 *   reliabilityScore and KYC fields only).
 * - No admin user/role route exists: no user listing for ADMIN, no role
 *   assignment/change, no deactivate/suspend writer (`suspendedUntil` is
 *   enforced at booking/session but never written — CP-103). The only
 *   `/api/v1/admin/*` route is `GET /api/v1/admin/ping`.
 * - Enforcement today is `requireRole(...)` over JWT claims:
 *   `authenticate` verifies the access token and `requireRole` throws 401
 *   UNAUTHORIZED (no claims) or 403 FORBIDDEN (role mismatch). The role is
 *   copied into the token at sign-in (`signAccessToken` embeds
 *   id/role/kycStatus) and verified from the payload per request — a DB
 *   role change would not affect live access tokens until refresh/re-login
 *   re-signs from the DB row.
 * - Role-matrix tests exist at the guard level (`middleware/rbac.test.ts`):
 *   401 unauthenticated, WORKER blocked from ADMIN/EMPLOYER routes (403),
 *   cross-employer IDOR denied, owning EMPLOYER + ADMIN allowed. The admin
 *   web's `/permissions` matrix is client-side classification (CP-84) —
 *   for unregistered rows it shows intent, not server enforcement.
 * - Audit logging for role events is absent: AdminAuditLog writers are the
 *   three attendance actions only (CP-104), so even a hypothetical role
 *   change today would leave no trail. There is also no audit-read route.
 */

export type AdminUserReadinessState = 'blocked';

export interface AdminUserApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const ADMIN_USER_API_FACTS: readonly AdminUserApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it manages no users.',
  },
  {
    id: 'signup.roles',
    route: 'POST /api/v1/auth/otp/send (+ verify) — role: WORKER | EMPLOYER',
    guard: 'Public OTP flow (rate-limited)',
    verifiedIn: 'server/api/src/services/otp-service.ts',
    note: 'Self-service signup can only ever create WORKER or EMPLOYER. ADMIN is excluded by the parameter type.',
  },
  {
    id: 'seed.admin',
    route: '— (seed provisioning, no HTTP surface)',
    guard: 'Direct DB seed',
    verifiedIn: 'packages/db/prisma/seed.ts + src/fixtures.ts',
    note: 'Exactly one fixture ADMIN (adminUserId) is provisioned by seed. There is no API path to create another.',
  },
  {
    id: 'me.self',
    route: 'GET /api/v1/me',
    guard: 'Authenticated (self only)',
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'Returns the caller\u2019s own role/kycStatus. No endpoint lists other users for ADMIN (CP-89/92 directories are gated shells).',
  },
  {
    id: 'require.role',
    route: '— (middleware on existing routes)',
    guard: "requireRole('ADMIN' | 'EMPLOYER' | 'WORKER')",
    verifiedIn: 'server/api/src/middleware/auth.ts',
    note: '401 UNAUTHORIZED without claims; 403 FORBIDDEN on role mismatch. Role comes from the JWT claim signed at issuance.',
  },
];

export interface AdminUserCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: AdminUserReadinessState;
  reason: string;
}

export const ADMIN_USER_CAPABILITIES: readonly AdminUserCapability[] = [
  {
    id: 'user.listing',
    label: 'Admin user listing',
    requestedBehaviour: 'List users/admins with role, status and timestamps for management.',
    state: 'blocked',
    reason:
      'No admin user-list endpoint exists for any role. Worker/employer directories are gated readiness pages (CP-89/CP-92).',
  },
  {
    id: 'role.change',
    label: 'Role assignment/change',
    requestedBehaviour: 'Grant, change or revoke a user\u2019s role.',
    state: 'blocked',
    reason:
      'No endpoint and no service writer touches User.role after creation. Roles are fixed at OTP signup (non-admin) or seed (admin).',
  },
  {
    id: 'account.controls',
    label: 'Suspend/deactivate controls',
    requestedBehaviour: 'Suspend or reactivate accounts (suspendedUntil).',
    state: 'blocked',
    reason:
      'suspendedUntil is enforced at booking/session (403 ACCOUNT_SUSPENDED) but has no writer — suspension is only possible via direct DB edits (CP-103).',
  },
  {
    id: 'self.protection',
    label: 'Self-lockout / escalation protections',
    requestedBehaviour:
      'Technically prevent self-demotion, last-admin removal and privilege escalation.',
    state: 'blocked',
    reason:
      'There is no write path to protect yet — the guards below are requirements for any future endpoint, not shipped behaviour.',
  },
  {
    id: 'role.audit',
    label: 'Role-change audit trail',
    requestedBehaviour: 'Record who changed whose role, when, before/after.',
    state: 'blocked',
    reason:
      'No role changes occur, and AdminAuditLog writers cover attendance only (CP-104). No audit-read route exists either.',
  },
];

export interface RoleModelFact {
  id: string;
  role: string;
  assignedWhere: string;
  changedViaApi: string;
  tokenEffect: string;
}

export const ROLE_MODEL: readonly RoleModelFact[] = [
  {
    id: 'worker',
    role: 'WORKER',
    assignedWhere: 'OTP signup (sendOtp role parameter)',
    changedViaApi: 'No — no endpoint or service writer updates role',
    tokenEffect: 'Embedded in access-token claims at sign-in; refresh re-signs from the DB row',
  },
  {
    id: 'employer',
    role: 'EMPLOYER',
    assignedWhere: 'OTP signup (sendOtp role parameter)',
    changedViaApi: 'No — same as WORKER',
    tokenEffect: 'Same claims behaviour as WORKER',
  },
  {
    id: 'admin',
    role: 'ADMIN',
    assignedWhere: 'Seed provisioning only (fixture adminUserId); excluded from OTP signup types',
    changedViaApi: 'No — admins cannot be created, promoted or demoted via any API',
    tokenEffect:
      'Same claims behaviour; a DB-side change would strand live tokens until refresh/re-login',
  },
];

export interface EscalationGuard {
  id: string;
  guard: string;
  requirement: string;
  currentState: string;
  state: AdminUserReadinessState;
}

export const ESCALATION_GUARDS: readonly EscalationGuard[] = [
  {
    id: 'no.self.signup.admin',
    guard: 'No self-service ADMIN creation',
    requirement: 'Public signup flows must never accept or default to ADMIN.',
    currentState:
      'Satisfied by type: sendOtp accepts only WORKER | EMPLOYER; ADMIN comes from seed only.',
    state: 'blocked',
  },
  {
    id: 'admin.only.caller',
    guard: 'ADMIN-only caller for any future change',
    requirement:
      "Role writes require requireRole('ADMIN') plus step-up confirmation and reason (CP-102 preconditions).",
    currentState: 'No write endpoint exists to guard; requireRole itself is tested (rbac.test.ts).',
    state: 'blocked',
  },
  {
    id: 'no.self.change',
    guard: 'No changing your own role',
    requirement: 'An admin must not demote/promote themselves via the management API.',
    currentState:
      'No endpoint exists; must be enforced server-side (not just hidden in UI) when one ships.',
    state: 'blocked',
  },
  {
    id: 'last.admin',
    guard: 'Last-admin protection',
    requirement: 'Refuse removing/demoting the final ADMIN (count check in the same transaction).',
    currentState:
      'No endpoint exists; seed provisions exactly one fixture ADMIN, so this guard is load-bearing from day one.',
    state: 'blocked',
  },
  {
    id: 'token.propagation',
    guard: 'Token-claim propagation defined',
    requirement:
      'Role changes must define when live tokens stop working (revoke sessions or wait for refresh) — claims are otherwise stale.',
    currentState:
      'Role is a JWT claim signed at issuance; refresh re-reads the DB user. No revocation-on-role-change path exists.',
    state: 'blocked',
  },
  {
    id: 'audit.trail',
    guard: 'Immutable audit of role changes',
    requirement:
      'Every grant/change/revoke writes an AdminAuditLog row (actor, target, before/after, reason) in the same transaction.',
    currentState:
      'No role writes occur; audit writers cover attendance only and there is no audit-read route (CP-104).',
    state: 'blocked',
  },
];

export type RoleTestState = 'covered' | 'untested' | AdminUserReadinessState;

export interface RoleTestCheck {
  id: string;
  scenario: string;
  state: RoleTestState;
  evidence: string;
}

export const ROLE_TEST_CHECKS: readonly RoleTestCheck[] = [
  {
    id: 'unauthenticated.401',
    scenario: 'Unauthenticated request → 401 UNAUTHORIZED',
    state: 'covered',
    evidence: 'middleware/rbac.test.ts asserts 401 for requests without claims.',
  },
  {
    id: 'worker.blocked',
    scenario: 'WORKER blocked from ADMIN and EMPLOYER routes → 403',
    state: 'covered',
    evidence:
      'rbac.test.ts asserts WORKER receives 403 FORBIDDEN on ADMIN/EMPLOYER-guarded routes.',
  },
  {
    id: 'owner.allowed',
    scenario: 'Owning EMPLOYER allowed; ADMIN allowed on admin routes',
    state: 'covered',
    evidence: 'rbac.test.ts asserts owner access and ADMIN ping access succeed.',
  },
  {
    id: 'idor',
    scenario: 'Cross-employer IDOR denied → 403',
    state: 'covered',
    evidence: 'rbac.test.ts asserts another employer\u2019s store returns 403 FORBIDDEN.',
  },
  {
    id: 'signup.admin.excluded',
    scenario: 'OTP signup cannot create an ADMIN account',
    state: 'untested',
    evidence:
      'Excluded by the sendOtp role union type; no test attempts role=ADMIN through the auth flow.',
  },
  {
    id: 'role.change.guards',
    scenario: 'Self-change / last-admin / escalation attempts rejected',
    state: 'blocked',
    evidence: 'No role-change endpoint exists to attack or assert against.',
  },
  {
    id: 'token.staleness',
    scenario: 'DB role change vs live token claims behaviour',
    state: 'blocked',
    evidence:
      'Claims are signed at issuance and re-read only on refresh; with no change path, propagation is undefined and untested.',
  },
  {
    id: 'role.audit',
    scenario: 'Role changes appear in the audit log',
    state: 'blocked',
    evidence:
      'No role writes exist; audit writers are attendance-only with no read route (CP-104).',
  },
];

export interface AdminUserTestStatus {
  id: string;
  label: string;
  state: 'pass' | AdminUserReadinessState;
  evidence: string;
}

export const ADMIN_USER_TEST_STATUS: readonly AdminUserTestStatus[] = [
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
      'Browser-verified sign-in gate and session clearing; backend requireRole 401/403 behaviour is covered by rbac.test.ts.',
  },
  {
    id: 'no.fabrication',
    label: 'No fabricated users, roles or requests',
    state: 'pass',
    evidence: 'No user row, role control or management request is rendered or sent.',
  },
  {
    id: 'no.escalation.controls',
    label: 'No escalation/self-lockout controls',
    state: 'pass',
    evidence:
      'The page renders no grant/promote/demote/suspend control; there is no write path to abuse from the UI.',
  },
  {
    id: 'listing',
    label: 'User listing rendering',
    state: 'blocked',
    evidence: 'No admin user-list endpoint exists.',
  },
  {
    id: 'role.change',
    label: 'Role change execution',
    state: 'blocked',
    evidence: 'No endpoint or service writer updates User.role.',
  },
  {
    id: 'guards',
    label: 'Self-change/last-admin guard enforcement',
    state: 'blocked',
    evidence: 'Guards are requirements for a future endpoint; nothing exists to enforce or test.',
  },
  {
    id: 'audit',
    label: 'Role-change audit display',
    state: 'blocked',
    evidence: 'No role events are written; no audit-read route exists (GAP-02).',
  },
];

export const ADMIN_USER_UNBLOCK_STEPS: readonly string[] = [
  'Add an ADMIN-guarded user/role read endpoint (own-role safe DTOs, no credential material) and register it; keep /permissions as the client-side matrix display only.',
  'If role writes are ever approved: ADMIN-only caller, no self-change, last-admin count guard in the same transaction, step-up confirmation + mandatory reason (CP-102 preconditions).',
  'Define token propagation on role change: revoke/expire existing sessions or document refresh-boundary semantics; test that a demoted admin loses access deterministically.',
  'Write AdminAuditLog rows for every grant/change/revoke (actor, target, before/after, reason) in the same transaction, and ship the audit-read route (CP-104/GAP-02).',
  'Give suspendedUntil a sanctioned writer (explicit suspend/reactivate actions with audit) or remove the dead enforcement field.',
  'Add backend tests: role-matrix 401/403 across routes, signup-cannot-create-ADMIN, self-change and last-admin rejections, token staleness after change, and audit contents; then render management UI only behind those contracts.',
];
