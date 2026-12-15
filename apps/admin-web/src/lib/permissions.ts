/**
 * Single source of truth for admin permissions (CP-84).
 *
 * The backend role model is exactly the Prisma `UserRole` enum
 * (`WORKER | EMPLOYER | ADMIN`) — there are no admin sub-roles or permission
 * tables. Every registered `/api/v1/admin/*` route is guarded by
 * `requireRole('ADMIN')` (`server/api/src/middleware/auth.ts`), so the client
 * mirror is deliberately simple: only a server-confirmed ADMIN session holds
 * these permissions. The server always remains the authority.
 *
 * `endpointState` is verified against the registered routes, not assumed:
 * - `enforced`   — route exists and is ADMIN-guarded
 * - `unregistered` — screen/action exists in the UI spec but no HTTP route is
 *   registered yet; actions must stay hidden and never fake success
 * - `client-only` — navigation/read-only UI with no API call
 */

export type AdminRoleName = 'WORKER' | 'EMPLOYER' | 'ADMIN';

export type AdminPermissionId =
  | 'admin.ping'
  | 'kyc.pending.read'
  | 'kyc.review.write'
  | 'disputes.detail.read'
  | 'disputes.resolve.write'
  | 'employers.read'
  | 'employers.verify.write'
  | 'workers.read'
  | 'workers.profile.read'
  | 'workers.verify.write'
  | 'shifts.read'
  | 'shifts.detail.read'
  | 'shifts.intervene.write'
  | 'attendance.read'
  | 'payments.read'
  | 'ledger.read'
  | 'reconciliation.read'
  | 'refunds.write'
  | 'risk.read'
  | 'audit.read'
  | 'notifications.read'
  | 'settings.read'
  | 'adminUsers.read'
  | 'roles.write'
  | 'access.matrix.read';

export type EndpointState = 'enforced' | 'unregistered' | 'client-only';

export interface AdminPermissionDefinition {
  id: AdminPermissionId;
  label: string;
  screen: string;
  action: string;
  method: 'GET' | 'POST' | null;
  path: string | null;
  endpointState: EndpointState;
  requiredRole: AdminRoleName;
  /** Where the backend guard/route was verified (or why it is missing). */
  verifiedIn: string;
}

export const ADMIN_PERMISSION_DEFINITIONS: readonly AdminPermissionDefinition[] = [
  {
    id: 'admin.ping',
    label: 'Admin API access check',
    screen: 'Sign-in / session hydration',
    action: 'Prove the server-confirmed session can reach an ADMIN-only route',
    method: 'GET',
    path: '/api/v1/admin/ping',
    endpointState: 'enforced',
    requiredRole: 'ADMIN',
    verifiedIn: "server/api/src/routes/me.ts — requireRole('ADMIN')",
  },
  {
    id: 'kyc.pending.read',
    label: 'Pending KYC queue',
    screen: 'KYC Review Queue',
    action: 'Load pending worker/employer KYC submissions',
    method: 'GET',
    path: '/api/v1/admin/kyc/pending',
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn: 'No pending-KYC route is registered in server/api/src/app.ts',
  },
  {
    id: 'kyc.review.write',
    label: 'KYC review decision',
    screen: 'KYC Review Queue',
    action: 'Approve or reject a KYC submission',
    method: 'POST',
    path: '/api/v1/admin/kyc/:userId/review',
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn: 'No KYC review route is registered in server/api/src/app.ts',
  },
  {
    id: 'disputes.detail.read',
    label: 'Dispute evidence review',
    screen: 'Dispute Review',
    action: 'Read dispute evidence, preservation history and resolution trail',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No dispute read/list/detail or audit-read route is registered; openDispute/resolveDispute are service-only (server/api/src/routes, services/attendance-service.ts)',
  },
  {
    id: 'disputes.resolve.write',
    label: 'Dispute resolution',
    screen: 'Dispute Resolution',
    action: 'Resolve or reject an attendance dispute (with penalty)',
    method: 'POST',
    path: '/api/v1/admin/disputes/:disputeId/resolve',
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn: 'No dispute-resolution route is registered in server/api/src/app.ts',
  },
  {
    id: 'employers.read',
    label: 'Employer directory',
    screen: 'Employer Management',
    action: 'List, search, filter and paginate employer records',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No employer list route is registered; only GET /api/v1/admin/ping is ADMIN-guarded (server/api/src/routes/me.ts)',
  },
  {
    id: 'employers.verify.write',
    label: 'Employer verification decision',
    screen: 'Employer Management',
    action: 'Approve, reject or request more information for an employer',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No employer verification route is registered; KYC routes are WORKER/EMPLOYER provider submissions (server/api/src/routes/kyc.ts)',
  },
  {
    id: 'workers.read',
    label: 'Worker directory',
    screen: 'Worker Management',
    action: 'List, search, filter and paginate worker records with masked sensitive fields',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN worker list route is registered; WORKER /api/v1/bookings is self-scoped and /api/v1/me returns only the caller',
  },
  {
    id: 'workers.profile.read',
    label: 'Worker profile and review evidence',
    screen: 'Worker Management',
    action: 'Read worker profile, KYC document status and review evidence',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN worker detail or KYC document route is registered; KYC routes are WORKER/EMPLOYER submissions (server/api/src/routes/kyc.ts)',
  },
  {
    id: 'workers.verify.write',
    label: 'Worker verification decisions',
    screen: 'Worker Verification Decisions',
    action: 'Approve, reject or request resubmission with a persisted reason code and audit entry',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN worker KYC decision route is registered; KYC routes are WORKER/EMPLOYER provider-driven submissions (server/api/src/routes/kyc.ts)',
  },
  {
    id: 'shifts.read',
    label: 'Shift directory',
    screen: 'Shift Management',
    action: 'List admin-visible shifts with status and date filters plus pagination',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN shift list route is registered; GET /api/v1/employer/shifts is EMPLOYER-only, owner-scoped and accepts no filters (server/api/src/routes/shifts.ts)',
  },
  {
    id: 'shifts.detail.read',
    label: 'Shift detail and lifecycle',
    screen: 'Shift Detail',
    action: 'Read full shift lifecycle state, history and audit data',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN shift detail route or shift history source is registered; only EMPLOYER owner-scoped shift routes exist (server/api/src/routes/shifts.ts)',
  },
  {
    id: 'shifts.intervene.write',
    label: 'Shift intervention',
    screen: 'Shift Detail',
    action: 'Cancel, pause, force-complete or reassign a shift with reason and audit history',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN shift intervention route is registered; employer edit/cancel are owner-checked and cannot be used by ADMIN',
  },
  {
    id: 'attendance.read',
    label: 'Attendance monitoring',
    screen: 'Attendance Monitoring',
    action: 'Read check-in/out and QR/geofence verification states with freshness',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN attendance read or HTTP check-in/out route is registered; AttendanceService is service-only (server/api/src/routes/attendance.ts, services/attendance-service.ts)',
  },
  {
    id: 'payments.read',
    label: 'Payment operations',
    screen: 'Payment Operations',
    action: 'Read payment records, provider references and payout statuses',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN payment read route is registered; wallet/topup are EMPLOYER-only and webhooks are gateway-facing (server/api/src/routes/wallet.ts, webhooks.ts)',
  },
  {
    id: 'ledger.read',
    label: 'Wallet and ledger explorer',
    screen: 'Wallet and Ledger Explorer',
    action: 'Read ledger accounts, transactions and entries with filters and pagination',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN ledger read route is registered; wallet balances are EMPLOYER-only and LedgerService is service-only (server/api/src/routes/wallet.ts, packages/db/src/ledger-service.ts)',
  },
  {
    id: 'reconciliation.read',
    label: 'Reconciliation results',
    screen: 'Reconciliation',
    action: 'Read per-account drift results and unmatched states',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No reconciliation run/result route is registered; LedgerService.auditAccount is service-only (packages/db/src/ledger-service.ts)',
  },
  {
    id: 'refunds.write',
    label: 'Refund and adjustment actions',
    screen: 'Refund and Adjustment Actions',
    action: 'Execute confirmed, reasoned refunds/adjustments with immutable audit result',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No ADMIN refund or adjustment route exists; refunds occur only via EMPLOYER shift cancel and adjustments do not exist (server/api/src/routes/shifts.ts, services/escrow-service.ts)',
  },
  {
    id: 'risk.read',
    label: 'Fraud/risk review queue',
    screen: 'Fraud / Risk Review Queue',
    action: 'Read backend-generated risk flags, explanations and review states',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No risk flag generation, queue or review route exists; reliabilityScore is service-internal (server/api/src/services/attendance-service.ts)',
  },
  {
    id: 'audit.read',
    label: 'Admin audit log',
    screen: 'Admin Audit Log',
    action:
      'Read audit entries (actor, action, target, metadata, timestamp) with filters and pagination',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No audit read route is registered; AdminAuditLog is written only by AttendanceService (server/api/src/services/attendance-service.ts)',
  },
  {
    id: 'notifications.read',
    label: 'Admin notifications',
    screen: 'Admin Notifications',
    action: 'Read operational alerts/inbox with unread state and permission-checked deep links',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No notifications feed route exists and NotificationService is never instantiated in app.ts (server/api/src/services/notification-service.ts)',
  },
  {
    id: 'settings.read',
    label: 'Admin settings',
    screen: 'Admin Settings',
    action: 'Read approved non-secret operational settings (never secrets or runtime edits)',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No settings endpoint exists; configuration is boot-time env only (server/api/src/config/env.ts)',
  },
  {
    id: 'adminUsers.read',
    label: 'Admin user directory',
    screen: 'Admin User and Role Management',
    action: 'List users/admins with roles and account status',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No admin user-list endpoint is registered; /me is self-only (server/api/src/routes/me.ts)',
  },
  {
    id: 'roles.write',
    label: 'Role assignment',
    screen: 'Admin User and Role Management',
    action: 'Grant/change/revoke roles and suspend accounts with self/last-admin guards and audit',
    method: null,
    path: null,
    endpointState: 'unregistered',
    requiredRole: 'ADMIN',
    verifiedIn:
      'No role-change endpoint or writer exists; roles are assigned only at OTP signup (WORKER/EMPLOYER) and seed (ADMIN)',
  },
  {
    id: 'access.matrix.read',
    label: 'Access matrix view',
    screen: 'Access Matrix',
    action: 'Read the permission/role matrix (no API call)',
    method: null,
    path: null,
    endpointState: 'client-only',
    requiredRole: 'ADMIN',
    verifiedIn: 'Client-side reference page; exposes no protected data',
  },
];

const PERMISSIONS_BY_ID = new Map<AdminPermissionId, AdminPermissionDefinition>(
  ADMIN_PERMISSION_DEFINITIONS.map((definition) => [definition.id, definition]),
);

export function getPermissionDefinition(id: AdminPermissionId): AdminPermissionDefinition {
  const definition = PERMISSIONS_BY_ID.get(id);
  if (!definition) {
    throw new Error(`Unknown admin permission: ${id}`);
  }
  return definition;
}

/**
 * Client-side mirror of `requireRole('ADMIN')`. Unknown or unauthenticated
 * roles hold no admin permissions. This never replaces the server check.
 */
export function roleHasPermission(role: string | null | undefined, id: AdminPermissionId): boolean {
  if (role !== 'ADMIN') return false;
  return getPermissionDefinition(id).requiredRole === 'ADMIN';
}

/** False when the action has no registered backend route yet (must stay hidden). */
export function isPermissionAvailable(id: AdminPermissionId): boolean {
  return getPermissionDefinition(id).endpointState !== 'unregistered';
}

export function describeEndpointState(state: EndpointState): {
  label: string;
  tone: 'success' | 'warning' | 'neutral';
} {
  if (state === 'enforced') return { label: 'Backend enforced', tone: 'success' };
  if (state === 'unregistered') return { label: 'Awaiting backend route', tone: 'warning' };
  return { label: 'Client-only', tone: 'neutral' };
}
