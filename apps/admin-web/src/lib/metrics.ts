/**
 * Operations metrics registry (CP-86).
 *
 * Every metric must point at a registered backend endpoint. Metrics without a
 * route stay `unregistered` and are rendered as unavailable — the dashboard
 * never displays fabricated zeros or cached guesses.
 *
 * Verified routes:
 * - `GET /api/v1/health` — public dependency health (`routes/health.ts`)
 * - `GET /api/v1/admin/ping` — ADMIN-only reachability check (`routes/me.ts`)
 */

export type MetricId =
  | 'platform.health'
  | 'admin.ping'
  | 'ops.pendingKyc'
  | 'ops.openDisputes'
  | 'ops.activeShifts'
  | 'ops.pendingPayouts';

export type MetricGroup = 'platform' | 'operations';
export type MetricState = 'live' | 'unregistered';

export interface MetricDefinition {
  id: MetricId;
  label: string;
  description: string;
  group: MetricGroup;
  endpoint: string | null;
  method: 'GET' | null;
  state: MetricState;
  requiredRole: string;
  source: string;
}

export const METRIC_DEFINITIONS: readonly MetricDefinition[] = [
  {
    id: 'platform.health',
    label: 'API dependency health',
    description: 'Postgres and Redis liveness reported by the public health route',
    group: 'platform',
    endpoint: '/api/v1/health',
    method: 'GET',
    state: 'live',
    requiredRole: 'Public',
    source: 'server/api/src/routes/health.ts',
  },
  {
    id: 'admin.ping',
    label: 'Admin API reachability',
    description: 'ADMIN-guarded round trip with measured client latency',
    group: 'platform',
    endpoint: '/api/v1/admin/ping',
    method: 'GET',
    state: 'live',
    requiredRole: 'ADMIN',
    source: "server/api/src/routes/me.ts — requireRole('ADMIN')",
  },
  {
    id: 'ops.pendingKyc',
    label: 'Pending KYC submissions',
    description: 'Count of worker/employer KYC submissions awaiting review',
    group: 'operations',
    endpoint: null,
    method: null,
    state: 'unregistered',
    requiredRole: 'ADMIN',
    source: 'No pending-KYC count or queue route is registered yet',
  },
  {
    id: 'ops.openDisputes',
    label: 'Open disputes',
    description: 'Count of attendance disputes awaiting resolution',
    group: 'operations',
    endpoint: null,
    method: null,
    state: 'unregistered',
    requiredRole: 'ADMIN',
    source: 'No dispute list/count route is registered yet',
  },
  {
    id: 'ops.activeShifts',
    label: 'Active shifts',
    description: 'Shifts currently in progress across all employers',
    group: 'operations',
    endpoint: null,
    method: null,
    state: 'unregistered',
    requiredRole: 'ADMIN',
    source: 'No admin shifts overview route is registered yet',
  },
  {
    id: 'ops.pendingPayouts',
    label: 'Pending payouts',
    description: 'Worker payouts awaiting processing',
    group: 'operations',
    endpoint: null,
    method: null,
    state: 'unregistered',
    requiredRole: 'ADMIN',
    source: 'No worker payouts read route is registered yet',
  },
];

export const LIVE_METRICS = METRIC_DEFINITIONS.filter((metric) => metric.state === 'live');
export const UNAVAILABLE_METRICS = METRIC_DEFINITIONS.filter(
  (metric) => metric.state === 'unregistered',
);

export interface HealthPayload {
  status: string;
  postgres: string;
  redis: string;
  timestamp: string;
}

export interface AdminPingPayload {
  pong: boolean;
  adminId: string;
}
