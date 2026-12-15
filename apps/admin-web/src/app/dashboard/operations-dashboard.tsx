'use client';

import { ApiClientError, HttpClient } from '@rozora/api-client';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '../../components/ui/form-controls';
import { Badge, Card, ErrorBanner } from '../../components/ui/primitives';
import { adminRequest } from '../../lib/admin-api';
import { describeAdminError, type AdminErrorKind } from '../../lib/admin-errors';
import { ADMIN_API_BASE } from '../../lib/env';
import {
  LIVE_METRICS,
  METRIC_DEFINITIONS,
  UNAVAILABLE_METRICS,
  type AdminPingPayload,
  type HealthPayload,
} from '../../lib/metrics';

type Loadable<T> =
  | { status: 'loading' }
  | { status: 'ok'; data: T; latencyMs?: number }
  | { status: 'error'; message: string; kind: AdminErrorKind };

async function fetchHealth(): Promise<HealthPayload> {
  return new HttpClient(ADMIN_API_BASE).request<HealthPayload>('/api/v1/health', {
    method: 'GET',
  });
}

function statusTone(value: string): 'success' | 'danger' | 'neutral' {
  if (value === 'ok' || value === 'up') return 'success';
  if (value === 'down' || value === 'degraded') return 'danger';
  return 'neutral';
}

function formatTime(value: Date | null): string {
  if (!value) return 'Not checked yet';
  return value.toLocaleTimeString([], { hour12: false });
}

export function OperationsDashboard() {
  const [health, setHealth] = useState<Loadable<HealthPayload>>({ status: 'loading' });
  const [ping, setPing] = useState<Loadable<AdminPingPayload>>({ status: 'loading' });
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    setHealth({ status: 'loading' });
    setPing({ status: 'loading' });

    const [healthResult, pingResult] = await Promise.allSettled([
      fetchHealth(),
      (async (): Promise<{ payload: AdminPingPayload; latencyMs: number }> => {
        const startedAt = performance.now();
        const payload = await adminRequest<AdminPingPayload>('/api/v1/admin/ping');
        return { payload, latencyMs: Math.round(performance.now() - startedAt) };
      })(),
    ]);

    if (healthResult.status === 'fulfilled') {
      setHealth({ status: 'ok', data: healthResult.value });
    } else {
      const err = healthResult.reason;
      setHealth({
        status: 'error',
        kind: 'error',
        message:
          err instanceof ApiClientError
            ? err.message
            : err instanceof Error
              ? err.message
              : 'Unable to reach the API health route.',
      });
    }

    if (pingResult.status === 'fulfilled') {
      setPing({
        status: 'ok',
        data: pingResult.value.payload,
        latencyMs: pingResult.value.latencyMs,
      });
    } else {
      const info = describeAdminError(pingResult.reason, 'Admin API check failed.');
      setPing({ status: 'error', message: info.message, kind: info.kind });
    }

    setLastCheckedAt(new Date());
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">Operations Dashboard</h1>
          <Badge tone="warning">Metrics · CP-86</Badge>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500" role="status" aria-live="polite">
            Last checked:{' '}
            <span className="font-semibold text-slate-700">{formatTime(lastCheckedAt)}</span>
          </span>
          <Button variant="secondary" onClick={() => void refresh()} disabled={refreshing}>
            {refreshing ? 'Checking…' : 'Refresh'}
          </Button>
        </div>
      </header>

      <p className="mb-8 max-w-3xl text-sm text-slate-600">
        Every value below comes from a registered backend route. Business metrics without an
        endpoint are shown as unavailable — the console never displays placeholder zeros or cached
        estimates.
      </p>

      <section aria-labelledby="platform-heading">
        <h2 id="platform-heading" className="mb-3 text-sm font-bold text-slate-900">
          Platform health
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">API dependencies</h3>
              {health.status === 'ok' && (
                <Badge tone={statusTone(health.data.status)}>{health.data.status}</Badge>
              )}
            </div>
            {health.status === 'loading' ? (
              <div className="mt-3 grid gap-2">
                <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
              </div>
            ) : health.status === 'error' ? (
              <div className="mt-3">
                <ErrorBanner message={health.message} />
                <p className="mt-2 text-xs text-slate-500">
                  <code>GET /api/v1/health</code> returned an error. Dependency values are not
                  guessed.
                </p>
              </div>
            ) : (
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
                  <dt className="text-slate-500">Reported</dt>
                  <dd className="font-mono text-[11px] text-slate-600">
                    {new Date(health.data.timestamp).toLocaleTimeString([], { hour12: false })}
                  </dd>
                </div>
              </dl>
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Admin API</h3>
              {ping.status === 'ok' && <Badge tone="success">reachable</Badge>}
            </div>
            {ping.status === 'loading' ? (
              <div className="mt-3 grid gap-2">
                <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
              </div>
            ) : ping.status === 'error' ? (
              <div className="mt-3">
                <ErrorBanner message={ping.message} />
                <p className="mt-2 text-xs text-slate-500">
                  ADMIN-only check via <code>GET /api/v1/admin/ping</code>.
                </p>
              </div>
            ) : (
              <dl className="mt-3 grid gap-2 text-sm">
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
            )}
          </Card>

          <Card>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Metric coverage</h3>
              <Badge tone={UNAVAILABLE_METRICS.length === 0 ? 'success' : 'warning'}>
                {LIVE_METRICS.length} of {METRIC_DEFINITIONS.length}
              </Badge>
            </div>
            <p className="mt-3 text-sm text-slate-600">
              {LIVE_METRICS.length} platform metric{LIVE_METRICS.length === 1 ? '' : 's'} connected
              to registered routes.
            </p>
            <p className="mt-2 text-xs text-slate-500">
              {UNAVAILABLE_METRICS.length} operational metric
              {UNAVAILABLE_METRICS.length === 1 ? '' : 's'} awaiting a backend endpoint. Their
              values stay blank instead of showing fabricated numbers.
            </p>
          </Card>
        </div>
      </section>

      <section aria-labelledby="operations-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="operations-heading" className="text-sm font-bold text-slate-900">
            Operational metrics
          </h2>
          <Badge tone="warning">Awaiting backend</Badge>
        </div>

        <Card>
          <h3 className="text-sm font-bold text-slate-900">
            No operational metrics are connected yet
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            The verified API registers no admin count/list routes for these metrics, so there is no
            empty state to display — zero would be a fabricated statistic. Each row below becomes a
            live value when its endpoint ships.
          </p>
          <ul className="mt-4 grid gap-2">
            {UNAVAILABLE_METRICS.map((metric) => (
              <li
                key={metric.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-semibold text-slate-800">{metric.label}</div>
                  <div className="text-slate-500">{metric.source}</div>
                </div>
                <Badge tone="neutral">No endpoint</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Metric sources</h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Metric</th>
                <th className="px-4 py-3 font-semibold">Group</th>
                <th className="px-4 py-3 font-semibold">Endpoint</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">State</th>
              </tr>
            </thead>
            <tbody>
              {METRIC_DEFINITIONS.map((metric) => (
                <tr key={metric.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{metric.label}</td>
                  <td className="px-4 py-3 capitalize text-slate-600">{metric.group}</td>
                  <td className="px-4 py-3">
                    {metric.method && metric.endpoint ? (
                      <code className="text-xs text-slate-700">
                        {metric.method} {metric.endpoint}
                      </code>
                    ) : (
                      <span className="text-xs text-slate-500">Not registered</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <code className="text-xs font-semibold text-teal-800">
                      {metric.requiredRole}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={metric.state === 'live' ? 'success' : 'warning'}>
                      {metric.state === 'live' ? 'Live' : 'Awaiting endpoint'}
                    </Badge>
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
