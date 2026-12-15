/**
 * Admin notifications readiness (CP-105).
 *
 * CP-105 requires operational alerts and unread/read state displayed if
 * supported, with deep-link and permission-aware content tests. The backend
 * has a Redis notification pipeline that is never wired into the app, so
 * this registry records the verified reality instead of inventing an inbox
 * or alert feed.
 *
 * Verified evidence (code is authoritative):
 * - `NotificationService` (server/api/src/services/notification-service.ts)
 *   is instantiated **nowhere** in `app.ts` and injected into no route;
 *   `enqueue`/`listForUser` have zero production callers (only the CP-33
 *   service test constructs it). No notification is ever sent by any flow.
 * - Storage is Redis-only (no Prisma model): per-user list
 *   `notifications:user:<id>` (LPUSH, trimmed to newest 50) plus a delivery
 *   queue `queue:notifications` with `attempts/maxAttempts: 3`. No consumer
 *   of that queue exists in server source, and no socket emit/broadcast or
 *   alert concept exists anywhere.
 * - Payload `UserNotification` = { id, userId, channel
 *   PUSH|WHATSAPP|SOCKET, title, body, read, createdAt }. There is **no
 *   deep-link field** (no entity type/id, URL or action), no severity/type
 *   taxonomy, and no admin/broadcast targeting — enqueue requires a concrete
 *   userId.
 * - Read state is decorative: `read` is always written `false` and no
 *   mark-read or unread-count method exists. An "unread" badge would
 *   permanently show every retained item as unread.
 * - `docs/FRONTEND_API_MAPPING.md` correctly marks
 *   `GET /api/v1/notifications` (WORKER) as `MISSING_BACKEND_API`; there is
 *   no ADMIN notifications row because no admin surface is documented or
 *   shipped. The only `/api/v1/admin/*` route is `GET /api/v1/admin/ping`.
 * - Tests: one CP-33 service test (enqueue → list matches id, queue length
 *   1). The 50-item trim, ordering, read-state, permission scoping and
 *   deep-link behaviour are all untested — and untestable over HTTP today.
 */

export type NotificationReadinessState = 'blocked';

export interface NotificationApiFact {
  id: string;
  route: string;
  guard: string;
  verifiedIn: string;
  note: string;
}

export const NOTIFICATION_API_FACTS: readonly NotificationApiFact[] = [
  {
    id: 'admin.ping',
    route: 'GET /api/v1/admin/ping',
    guard: "requireRole('ADMIN')",
    verifiedIn: 'server/api/src/routes/me.ts',
    note: 'The only registered /api/v1/admin/* route; it returns no alerts or notifications.',
  },
  {
    id: 'feed.missing',
    route: 'GET /api/v1/notifications — not registered',
    guard: '— (mapping says WORKER)',
    verifiedIn: 'docs/FRONTEND_API_MAPPING.md (correctly MISSING_BACKEND_API)',
    note: 'No notifications feed exists for WORKER, EMPLOYER or ADMIN. The service behind it is unwired.',
  },
  {
    id: 'service.unwired',
    route: '— (service only, never instantiated)',
    guard: '—',
    verifiedIn: 'server/api/src/app.ts (zero NotificationService references)',
    note: 'enqueue/listForUser have no production callers; only notification-service.test.ts constructs the service.',
  },
  {
    id: 'delivery.queue',
    route: 'queue:notifications (Redis list)',
    guard: 'Internal writers only',
    verifiedIn: 'server/api/src/services/notification-service.ts',
    note: 'Entries carry attempts/maxAttempts=3, but no consumer exists in server source to deliver them.',
  },
  {
    id: 'alerts.absent',
    route: '— (no alert/broadcast concept)',
    guard: '—',
    verifiedIn: 'server/api/src (zero emit/broadcast/alert hits in non-test source)',
    note: 'No operational-alert types, severities, admin targeting or socket emission exist.',
  },
];

export interface NotificationCapability {
  id: string;
  label: string;
  requestedBehaviour: string;
  state: NotificationReadinessState;
  reason: string;
}

export const NOTIFICATION_CAPABILITIES: readonly NotificationCapability[] = [
  {
    id: 'alerts.display',
    label: 'Operational alerts display',
    requestedBehaviour: 'Show backend operational alerts routed to admins.',
    state: 'blocked',
    reason:
      'No alert concept, taxonomy or admin targeting exists. enqueue requires a concrete userId and is never called.',
  },
  {
    id: 'inbox.listing',
    label: 'Inbox listing',
    requestedBehaviour: 'List the admin user\u2019s notifications newest-first.',
    state: 'blocked',
    reason:
      'listForUser exists but is unreachable: no route, and the service is not even instantiated by the app. Storage is per-user Redis capped at 50.',
  },
  {
    id: 'unread.state',
    label: 'Unread/read state',
    requestedBehaviour: 'Show unread counts and mark notifications read.',
    state: 'blocked',
    reason:
      'read is always written false and no mark-read/unread-count method exists. Any badge would lie permanently.',
  },
  {
    id: 'deep.links',
    label: 'Deep links',
    requestedBehaviour: 'Link each notification to its entity (shift, dispute, payout\u2026).',
    state: 'blocked',
    reason:
      'The payload has no entity type/id, URL or action field — only free-text title/body. Deep links cannot be derived safely.',
  },
  {
    id: 'permission.content',
    label: 'Permission-aware content',
    requestedBehaviour: 'Ensure each admin sees only notifications/content their role permits.',
    state: 'blocked',
    reason:
      'No endpoint exists to scope by role; free-text bodies could leak cross-role content if a feed were exposed naively.',
  },
];

export interface NotificationPayloadField {
  id: string;
  field: string;
  type: string;
  exposure: string;
}

export const NOTIFICATION_PAYLOAD_FIELDS: readonly NotificationPayloadField[] = [
  {
    id: 'id',
    field: 'id',
    type: 'UUID (randomUUID)',
    exposure: 'Display candidate as opaque identifier.',
  },
  {
    id: 'user',
    field: 'userId',
    type: 'String (target user)',
    exposure: 'Internal routing key; an admin feed must scope by the caller’s own ID server-side.',
  },
  {
    id: 'channel',
    field: 'channel',
    type: 'Enum PUSH | WHATSAPP | SOCKET',
    exposure: 'Display candidate (delivery channel intent, not proof of delivery).',
  },
  {
    id: 'title',
    field: 'title',
    type: 'String (free text)',
    exposure:
      'Display candidate only inside an authorized feed; free text may embed sensitive detail.',
  },
  {
    id: 'body',
    field: 'body',
    type: 'String (free text)',
    exposure:
      'Display candidate under the same constraint; never treat as a deep link or instruction.',
  },
  {
    id: 'read',
    field: 'read',
    type: 'Boolean (always false today)',
    exposure: 'Not displayable as state: nothing ever sets it true.',
  },
  {
    id: 'created',
    field: 'createdAt',
    type: 'ISO string',
    exposure: 'Display candidate with explicit timezone, once a feed exists.',
  },
];

export interface PipelineFact {
  id: string;
  aspect: string;
  currentState: string;
  required: string;
}

export const PIPELINE_FACTS: readonly PipelineFact[] = [
  {
    id: 'wiring',
    aspect: 'App wiring',
    currentState: 'NotificationService is never constructed in app.ts; no flow calls enqueue.',
    required:
      'Instantiate and inject the service, with explicit producers (which events notify whom).',
  },
  {
    id: 'storage',
    aspect: 'Storage',
    currentState:
      'Redis per-user list, LPUSH + LTRIM to newest 50; no DB model, no retention beyond the cap, lost on Redis flush.',
    required:
      'Documented retention; DB persistence if notifications must survive cache loss or be auditable.',
  },
  {
    id: 'delivery',
    aspect: 'Delivery',
    currentState:
      'queue:notifications entries carry attempts/maxAttempts 3, but no consumer exists in server source.',
    required:
      'A delivery worker (or documented external consumer) with failure/dead-letter visibility.',
  },
  {
    id: 'read.state',
    aspect: 'Read state',
    currentState: 'read:false at enqueue; no mark-read, mark-all-read or unread-count anywhere.',
    required: 'Server-side read-state transitions scoped to the owning user.',
  },
  {
    id: 'deep.link.fields',
    aspect: 'Deep-link fields',
    currentState:
      'None. Title/body free text only; entity context exists solely in producers\u2019 heads.',
    required:
      'Typed entity reference (kind + id) populated by producers, validated against caller permissions at render time.',
  },
];

export type NotificationTestState = 'covered' | 'untested' | NotificationReadinessState;

export interface NotificationTestCheck {
  id: string;
  scenario: string;
  state: NotificationTestState;
  evidence: string;
}

export const NOTIFICATION_TEST_CHECKS: readonly NotificationTestCheck[] = [
  {
    id: 'enqueue.list',
    scenario: 'Enqueue → list returns the notification; delivery queue grows',
    state: 'covered',
    evidence:
      'notification-service.test.ts (CP-33) asserts list length/id match and queue length 1.',
  },
  {
    id: 'cap.trim',
    scenario: 'Per-user list trims to newest 50',
    state: 'untested',
    evidence:
      'LTRIM 0 49 exists in enqueue, but no test enqueues >50 items or asserts eviction/order.',
  },
  {
    id: 'read.transition',
    scenario: 'Mark-read and unread-count transitions',
    state: 'untested',
    evidence: 'No mark-read method exists to test; read is permanently false.',
  },
  {
    id: 'permissions',
    scenario: 'Feed scoping: only the owner (or ADMIN per contract) can list',
    state: 'blocked',
    evidence: 'No HTTP endpoint exists to probe with other users\u2019 tokens or roles.',
  },
  {
    id: 'deep.links',
    scenario: 'Deep link resolves to the right entity and respects permissions',
    state: 'blocked',
    evidence: 'Payload carries no entity reference; there is nothing to resolve.',
  },
  {
    id: 'producer.coverage',
    scenario: 'Real flows enqueue notifications (booking, dispute, payout\u2026)',
    state: 'untested',
    evidence: 'Zero production callers of enqueue; the CP-33 test is the only constructor.',
  },
  {
    id: 'delivery.consumer',
    scenario: 'Delivery queue is consumed with retry/dead-letter behaviour',
    state: 'untested',
    evidence:
      'attempts/maxAttempts are written but no consumer exists in server source to exercise.',
  },
];

export interface NotificationTestStatus {
  id: string;
  label: string;
  state: 'pass' | NotificationReadinessState;
  evidence: string;
}

export const NOTIFICATION_TEST_STATUS: readonly NotificationTestStatus[] = [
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
    label: 'No fabricated alerts, counts or requests',
    state: 'pass',
    evidence: 'No notification, unread badge or feed request is rendered or sent.',
  },
  {
    id: 'no.bell',
    label: 'No fake bell/unread UI',
    state: 'pass',
    evidence:
      'The shell renders no notification bell or badge; a permanently-false unread state cannot be honestly displayed.',
  },
  {
    id: 'alerts',
    label: 'Operational alert rendering',
    state: 'blocked',
    evidence: 'No alert concept or admin-targeted notification exists.',
  },
  {
    id: 'inbox',
    label: 'Inbox listing rendering',
    state: 'blocked',
    evidence: 'listForUser is unreachable (unwired service, no route).',
  },
  {
    id: 'unread',
    label: 'Unread/read state rendering',
    state: 'blocked',
    evidence: 'read is never set true; no transitions exist.',
  },
  {
    id: 'deep.links',
    label: 'Deep-link behaviour',
    state: 'blocked',
    evidence: 'No entity reference fields exist in the payload.',
  },
];

export const NOTIFICATION_UNBLOCK_STEPS: readonly string[] = [
  'Wire NotificationService into the app with explicit producers: which domain events notify which users/roles, with typed payloads (kind, entityId, deep-link path) instead of free text alone.',
  'Add mark-read / mark-all-read and unread-count operations scoped server-side to the owning user; persist read state (DB or documented Redis semantics with retention).',
  'Define the admin surface honestly: either admins receive their own per-user inbox (same feed, ADMIN role) or a separate operational-alerts concept with severities and targeting — do not repurpose user notifications as alerts.',
  'Register permission-aware feed endpoints (owner-scoped; ADMIN only where the contract says so) and validate deep links against the caller\u2019s permissions at render time.',
  'Ship (or document) the delivery consumer for queue:notifications with retry/dead-letter visibility; today entries would accumulate unconsumed.',
  'Add backend tests: enqueue from real flows, 50-cap trim and ordering, read transitions, cross-user/role isolation (401/403), deep-link resolution, and empty-feed behaviour; then render with loading/error/empty states.',
];
