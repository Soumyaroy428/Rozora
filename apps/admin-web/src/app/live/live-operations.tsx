'use client';

import { HttpClient } from '@rozora/api-client';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui/form-controls';
import { Badge, Card, ErrorBanner } from '../../components/ui/primitives';
import { adminRequest } from '../../lib/admin-api';
import { describeAdminError, type AdminErrorKind } from '../../lib/admin-errors';
import { ADMIN_API_BASE } from '../../lib/env';
import {
  LIVE_CAPABILITIES,
  LIVE_CONNECTION_DESCRIPTIONS,
  LIVE_CONNECTION_LABELS,
  LIVE_POLL_INTERVAL_MS,
  LIVE_REQUEST_TIMEOUT_MS,
  LIVE_STALE_AFTER_MS,
  resolveConnectionState,
  type AdminPingPayload,
  type HealthPayload,
  type LiveConnectionState,
  type LiveSourceState,
} from '../../lib/live';

type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral';

interface TimedPayload<T> {
  payload: T;
  latencyMs: number;
}

const CONNECTION_TONE: Record<LiveConnectionState, BadgeTone> = {
  connecting: 'neutral',
  live: 'success',
  reconnecting: 'warning',
  stale: 'danger',
  offline: 'danger',
};

function initialSource<T>(): LiveSourceState<T> {
  return { status: 'loading', data: null, latencyMs: null, receivedAt: null, error: null };
}

function fetchHealth(signal: AbortSignal): Promise<HealthPayload> {
  return new HttpClient(ADMIN_API_BASE).request<HealthPayload>('/api/v1/health', {
    method: 'GET',
    signal,
  });
}

function describeLiveError(
  err: unknown,
  fallback: string,
): { message: string; kind: AdminErrorKind } {
  if (err instanceof Error && err.name === 'AbortError') {
    return {
      kind: 'error',
      message: `The request timed out after ${Math.round(LIVE_REQUEST_TIMEOUT_MS / 1000)} seconds.`,
    };
  }
  return describeAdminError(err, fallback);
}

function formatClock(at: number | null): string {
  if (at === null) return '—';
  return new Date(at).toLocaleTimeString([], { hour12: false });
}

function formatRelative(at: number | null, now: number): string {
  if (at === null) return 'no successful response yet';
  const seconds = Math.max(0, Math.floor((now - at) / 1000));
  if (seconds < 2) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s ago`;
}

function statusTone(value: string): BadgeTone {
  if (value === 'ok' || value === 'up') return 'success';
  if (value === 'down' || value === 'degraded') return 'danger';
  return 'neutral';
}

function SourceStatusBadge({
  state,
  online,
  now,
}: {
  state: LiveSourceState<unknown>;
  online: boolean;
  now: number;
}) {
  if (state.status === 'loading') return <Badge tone="neutral">connecting</Badge>;

  const age = state.receivedAt === null ? Number.POSITIVE_INFINITY : now - state.receivedAt;
  if (state.status === 'ok' && age < LIVE_STALE_AFTER_MS) {
    return online ? <Badge tone="success">fresh</Badge> : <Badge tone="warning">last known</Badge>;
  }
  if (state.status === 'ok') return <Badge tone="danger">stale</Badge>;
  if (state.receivedAt === null) return <Badge tone="danger">no data</Badge>;
  return <Badge tone="warning">last known</Badge>;
}

export function LiveOperations() {
  const [health, setHealth] = useState<LiveSourceState<HealthPayload>>(
    initialSource<HealthPayload>,
  );
  const [ping, setPing] = useState<LiveSourceState<AdminPingPayload>>(
    initialSource<AdminPingPayload>,
  );
  const [checking, setChecking] = useState(true);
  const [online, setOnline] = useState(true);
  const [lastAttemptAt, setLastAttemptAt] = useState<number | null>(null);
  const [lastSuccessAt, setLastSuccessAt] = useState<number | null>(null);
  const [lastCycleHadError, setLastCycleHadError] = useState(false);
  const [nextPollAt, setNextPollAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const startedAtRef = useRef(Date.now());
  const runCycleRef = useRef<() => void>(() => {});

  useEffect(() => {
    const ticker = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(ticker);
  }, []);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let inFlight = false;
    let activeController: AbortController | null = null;

    function clearTimer() {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
    }

    function scheduleNext() {
      clearTimer();
      if (disposed) return;
      if (document.visibilityState === 'hidden') {
        setNextPollAt(null);
        return;
      }
      const dueAt = Date.now() + LIVE_POLL_INTERVAL_MS;
      setNextPollAt(dueAt);
      timer = setTimeout(() => {
        void runCycle();
      }, LIVE_POLL_INTERVAL_MS);
    }

    async function runCycle() {
      if (disposed || inFlight) return;
      clearTimer();

      if (document.visibilityState === 'hidden') {
        setNextPollAt(null);
        return;
      }

      inFlight = true;
      setChecking(true);
      setNextPollAt(null);

      const controller = new AbortController();
      activeController = controller;
      const timeoutId = setTimeout(() => controller.abort(), LIVE_REQUEST_TIMEOUT_MS);
      const init: RequestInit = { method: 'GET', signal: controller.signal };

      const [healthResult, pingResult] = await Promise.allSettled([
        (async (): Promise<TimedPayload<HealthPayload>> => {
          const startedAt = performance.now();
          const payload = await fetchHealth(controller.signal);
          return { payload, latencyMs: Math.round(performance.now() - startedAt) };
        })(),
        (async (): Promise<TimedPayload<AdminPingPayload>> => {
          const startedAt = performance.now();
          const payload = await adminRequest<AdminPingPayload>('/api/v1/admin/ping', init);
          return { payload, latencyMs: Math.round(performance.now() - startedAt) };
        })(),
      ]);

      clearTimeout(timeoutId);
      activeController = null;
      if (disposed) return;

      const completedAt = Date.now();

      if (healthResult.status === 'fulfilled') {
        setHealth({
          status: 'ok',
          data: healthResult.value.payload,
          latencyMs: healthResult.value.latencyMs,
          receivedAt: completedAt,
          error: null,
        });
      } else {
        const info = describeLiveError(healthResult.reason, 'Dependency health check failed.');
        setHealth((previous) => ({ ...previous, status: 'error', error: info }));
      }

      if (pingResult.status === 'fulfilled') {
        setPing({
          status: 'ok',
          data: pingResult.value.payload,
          latencyMs: pingResult.value.latencyMs,
          receivedAt: completedAt,
          error: null,
        });
      } else {
        const info = describeLiveError(pingResult.reason, 'Admin API check failed.');
        setPing((previous) => ({ ...previous, status: 'error', error: info }));
      }

      const failed = healthResult.status === 'rejected' || pingResult.status === 'rejected';
      setLastAttemptAt(completedAt);
      setLastCycleHadError(failed);
      if (!failed || healthResult.status === 'fulfilled' || pingResult.status === 'fulfilled') {
        setLastSuccessAt(completedAt);
      }

      setChecking(false);
      inFlight = false;
      scheduleNext();
    }

    runCycleRef.current = () => {
      void runCycle();
    };

    function handleOnline() {
      setOnline(true);
      runCycleRef.current();
    }

    function handleOffline() {
      setOnline(false);
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        runCycleRef.current();
      }
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    setOnline(navigator.onLine);

    void runCycle();

    return () => {
      disposed = true;
      clearTimer();
      activeController?.abort();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const connection = resolveConnectionState({
    online,
    hasCompletedCycle: lastAttemptAt !== null,
    startedAt: startedAtRef.current,
    lastSuccessAt,
    lastCycleHadError,
    now,
  });

  const nextCheckSeconds =
    nextPollAt === null ? null : Math.max(0, Math.ceil((nextPollAt - now) / 1000));

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold text-slate-900">Live Operations</h1>
            <Badge tone="warning">Live · CP-87</Badge>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Freshness of the verified operational signals. Only routes registered in the API are
            polled; active shifts and realtime updates stay explicitly unavailable.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge tone={CONNECTION_TONE[connection]}>{LIVE_CONNECTION_LABELS[connection]}</Badge>
          <Button variant="secondary" onClick={() => runCycleRef.current()} disabled={checking}>
            {checking ? 'Checking…' : 'Check now'}
          </Button>
        </div>
      </header>

      <p className="sr-only" role="status" aria-live="polite">
        Live operations status: {LIVE_CONNECTION_LABELS[connection]}.
      </p>

      <section aria-labelledby="connection-heading">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="connection-heading" className="text-sm font-bold text-slate-900">
            Connection
          </h2>
          <Badge tone={CONNECTION_TONE[connection]}>{LIVE_CONNECTION_LABELS[connection]}</Badge>
        </div>
        <Card>
          <p className="text-sm text-slate-700">{LIVE_CONNECTION_DESCRIPTIONS[connection]}</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Last successful update
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {formatClock(lastSuccessAt)}
              </dd>
              <dd className="text-xs text-slate-500">{formatRelative(lastSuccessAt, now)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Last attempt
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {formatClock(lastAttemptAt)}
              </dd>
              <dd className="text-xs text-slate-500">{formatRelative(lastAttemptAt, now)}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Next check
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {checking
                  ? 'Running now'
                  : nextCheckSeconds !== null
                    ? `in ${nextCheckSeconds}s`
                    : 'Paused while hidden'}
              </dd>
              <dd className="text-xs text-slate-500">
                Every {LIVE_POLL_INTERVAL_MS / 1000}s after a response
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Stale window
              </dt>
              <dd className="mt-1 text-sm font-semibold text-slate-900">
                {LIVE_STALE_AFTER_MS / 1000} seconds
              </dd>
              <dd className="text-xs text-slate-500">
                Requests abort after {LIVE_REQUEST_TIMEOUT_MS / 1000}s
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-slate-500">
            Polling pauses while this tab is hidden, runs immediately when it becomes visible, and
            re-checks as soon as the browser reports that connectivity returned.
          </p>
        </Card>
      </section>

      <section aria-labelledby="sources-heading" className="mt-10">
        <h2 id="sources-heading" className="mb-3 text-sm font-bold text-slate-900">
          Verified operational states
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">API dependencies</h3>
              <SourceStatusBadge state={health} online={online} now={now} />
            </div>

            {health.status === 'loading' ? (
              <div className="mt-3 grid gap-2" aria-label="Loading dependency health">
                <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
              </div>
            ) : health.data ? (
              <dl className="mt-3 grid gap-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Postgres</dt>
                  <dd>
                    <Badge tone={statusTone(health.data.postgres)}>{health.data.postgres}</Badge>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Redis</dt>
                  <dd>
                    <Badge tone={statusTone(health.data.redis)}>{health.data.redis}</Badge>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Round trip</dt>
                  <dd className="font-semibold text-slate-900">{health.latencyMs} ms</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">API timestamp</dt>
                  <dd className="font-mono text-[11px] text-slate-600">
                    {new Date(health.data.timestamp).toLocaleTimeString([], { hour12: false })}
                  </dd>
                </div>
              </dl>
            ) : null}

            {health.error && (
              <div className="mt-3">
                <ErrorBanner message={health.error.message} />
              </div>
            )}

            <p className="mt-3 text-xs text-slate-500">
              {health.receivedAt !== null ? (
                <>
                  Updated {formatClock(health.receivedAt)} ({formatRelative(health.receivedAt, now)}
                  ){health.status === 'error' ? ' — showing last verified values.' : '.'}
                </>
              ) : (
                'No successful response yet from GET /api/v1/health.'
              )}
            </p>
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Admin API</h3>
              <SourceStatusBadge state={ping} online={online} now={now} />
            </div>

            {ping.status === 'loading' ? (
              <div className="mt-3 grid gap-2" aria-label="Loading admin API state">
                <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-slate-100" />
              </div>
            ) : ping.data ? (
              <dl className="mt-3 grid gap-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Reachability</dt>
                  <dd>
                    <Badge tone={ping.data.pong ? 'success' : 'danger'}>
                      {ping.data.pong ? 'reachable' : 'no pong'}
                    </Badge>
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Round trip</dt>
                  <dd className="font-semibold text-slate-900">{ping.latencyMs} ms</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Admin ID</dt>
                  <dd className="font-mono text-[11px] text-slate-600">
                    {ping.data.adminId.slice(0, 8)}…
                  </dd>
                </div>
              </dl>
            ) : null}

            {ping.error && (
              <div className="mt-3">
                <ErrorBanner message={ping.error.message} />
              </div>
            )}

            <p className="mt-3 text-xs text-slate-500">
              {ping.receivedAt !== null ? (
                <>
                  Updated {formatClock(ping.receivedAt)} ({formatRelative(ping.receivedAt, now)})
                  {ping.status === 'error' ? ' — showing last verified values.' : '.'}
                </>
              ) : (
                'No successful response yet from ADMIN GET /api/v1/admin/ping.'
              )}
            </p>
          </Card>
        </div>
      </section>

      <section aria-labelledby="shifts-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="shifts-heading" className="text-sm font-bold text-slate-900">
            Active shifts
          </h2>
          <Badge tone="warning">Unavailable</Badge>
        </div>
        <Card>
          <p className="max-w-3xl text-sm text-slate-700">
            No active-shift count is displayed. The verified backend has no ADMIN read route for
            shifts and no realtime channel to stream them, so any number here would be fabricated.
          </p>
          <ul className="mt-4 grid gap-2 text-xs text-slate-600">
            <li className="rounded-lg bg-slate-50 px-3 py-2">
              <code>server/api/src/routes/shifts.ts</code> — shift routes are employer-scoped; there
              is no all-employer admin overview.
            </li>
            <li className="rounded-lg bg-slate-50 px-3 py-2">
              <code>server/api/package.json</code> — no Socket.IO or WebSocket dependency is
              declared.
            </li>
            <li className="rounded-lg bg-slate-50 px-3 py-2">
              <code>server/api/src/app.ts</code> — only HTTP routes are registered; no realtime
              upgrade handler exists.
            </li>
          </ul>
          <p className="mt-4 text-xs text-slate-500">
            When an admin shifts endpoint or realtime channel ships, register it in{' '}
            <code>src/lib/live.ts</code> and replace this unavailable state.
          </p>
        </Card>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Live capability registry</h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Capability</th>
                <th className="px-4 py-3 font-semibold">State</th>
                <th className="px-4 py-3 font-semibold">Transport</th>
                <th className="px-4 py-3 font-semibold">Endpoint</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {LIVE_CAPABILITIES.map((capability) => (
                <tr key={capability.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{capability.label}</div>
                    <div className="text-xs text-slate-500">{capability.description}</div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={capability.mode === 'polling' ? 'success' : 'warning'}>
                      {capability.mode === 'polling' ? 'Polling' : 'Unavailable'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {capability.transport ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    {capability.endpoint ? (
                      <code className="text-xs text-slate-700">{capability.endpoint}</code>
                    ) : (
                      <span className="text-xs text-slate-400">Not registered</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {capability.requiredRole ? (
                      <code className="text-xs font-semibold text-teal-800">
                        {capability.requiredRole}
                      </code>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {capability.evidence}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>
    </main>
  );
}
