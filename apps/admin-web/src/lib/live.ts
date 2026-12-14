/**
 * Live operations registry and freshness policy (CP-87).
 *
 * Verified live sources:
 * - `GET /api/v1/health` — public dependency health (`server/api/src/routes/health.ts`)
 * - `GET /api/v1/admin/ping` — ADMIN-only round trip (`server/api/src/routes/me.ts`)
 *
 * There is no realtime transport to subscribe to: `server/api/package.json`
 * declares no Socket.IO/WebSocket dependency and `server/api/src/app.ts`
 * registers only HTTP routes. There is also no admin active-shifts read route:
 * `server/api/src/routes/shifts.ts` exposes employer-scoped routes only. Both
 * capabilities are listed as unavailable instead of inventing a channel or a
 * placeholder count.
 */

import type { AdminErrorKind } from './admin-errors';
import type { AdminPingPayload, HealthPayload } from './metrics';

export type { AdminPingPayload, HealthPayload };

/** Poll cadence after a request settles. */
export const LIVE_POLL_INTERVAL_MS = 15_000;

/** Data is stale when no poll has succeeded for this long. */
export const LIVE_STALE_AFTER_MS = 45_000;

/** Abort a hung request so the next poll can run. */
export const LIVE_REQUEST_TIMEOUT_MS = 10_000;

export type LiveConnectionState = 'connecting' | 'live' | 'reconnecting' | 'stale' | 'offline';

export const LIVE_CONNECTION_LABELS: Record<LiveConnectionState, string> = {
  connecting: 'Connecting',
  live: 'Live',
  reconnecting: 'Reconnecting',
  stale: 'Stale data',
  offline: 'Offline',
};

export const LIVE_CONNECTION_DESCRIPTIONS: Record<LiveConnectionState, string> = {
  connecting: 'Opening the first verified checks against the admin API.',
  live: 'Both verified checks returned fresh data inside the stale window.',
  reconnecting:
    'The latest check did not fully succeed. Last verified values stay visible while polling retries.',
  stale: `No successful update for ${LIVE_STALE_AFTER_MS / 1000} seconds. The values below are the last known state, not live data.`,
  offline:
    'The browser reports no network connection. Polling retries automatically and runs immediately when connectivity returns.',
};

export interface ConnectionStateInput {
  online: boolean;
  hasCompletedCycle: boolean;
  startedAt: number;
  lastSuccessAt: number | null;
  lastCycleHadError: boolean;
  now: number;
}

/**
 * Resolves the connection badge from verified poll outcomes.
 *
 * - `offline` takes precedence while the browser reports no network.
 * - Data goes `stale` only when the newest successful response is older than
 *   the stale window, regardless of how many failed retries happened.
 * - A partial/total failure inside the stale window is `reconnecting`, not
 *   `live`, so the UI never claims freshness it did not receive.
 */
export function resolveConnectionState(input: ConnectionStateInput): LiveConnectionState {
  if (!input.online) return 'offline';
  if (!input.hasCompletedCycle) return 'connecting';

  const newestDataAt = input.lastSuccessAt ?? input.startedAt;
  if (input.now - newestDataAt >= LIVE_STALE_AFTER_MS) return 'stale';
  if (input.lastSuccessAt === null || input.lastCycleHadError) return 'reconnecting';
  return 'live';
}

export type LiveCapabilityMode = 'polling' | 'unavailable';

export interface LiveCapability {
  id: string;
  label: string;
  description: string;
  mode: LiveCapabilityMode;
  transport: 'HTTP polling' | null;
  endpoint: string | null;
  requiredRole: 'Public' | 'ADMIN' | null;
  evidence: string;
}

export const LIVE_CAPABILITIES: readonly LiveCapability[] = [
  {
    id: 'platform.health',
    label: 'API dependency health',
    description: 'Postgres and Redis liveness with the server-reported timestamp',
    mode: 'polling',
    transport: 'HTTP polling',
    endpoint: '/api/v1/health',
    requiredRole: 'Public',
    evidence: 'Returns status/postgres/redis/timestamp; HTTP 503 when a dependency is down.',
  },
  {
    id: 'admin.ping',
    label: 'Admin API reachability',
    description: 'ADMIN-guarded round trip with measured client latency',
    mode: 'polling',
    transport: 'HTTP polling',
    endpoint: '/api/v1/admin/ping',
    requiredRole: 'ADMIN',
    evidence: "ADMIN role enforced by requireRole('ADMIN') in server/api/src/routes/me.ts.",
  },
  {
    id: 'shifts.active',
    label: 'Active shifts',
    description: 'Shifts currently in progress across all employers',
    mode: 'unavailable',
    transport: null,
    endpoint: null,
    requiredRole: null,
    evidence:
      'server/api/src/routes/shifts.ts exposes employer-scoped shift routes only; no ADMIN overview route exists.',
  },
  {
    id: 'realtime.updates',
    label: 'Realtime push updates',
    description: 'Server-pushed operational state without polling',
    mode: 'unavailable',
    transport: null,
    endpoint: null,
    requiredRole: null,
    evidence:
      'server/api/package.json has no Socket.IO/WebSocket dependency and server/api/src/app.ts registers no upgrade handler.',
  },
];

/** Load state for one polled source; last-known data is preserved on errors. */
export interface LiveSourceState<T> {
  status: 'loading' | 'ok' | 'error';
  data: T | null;
  latencyMs: number | null;
  receivedAt: number | null;
  error: { message: string; kind: AdminErrorKind } | null;
}
