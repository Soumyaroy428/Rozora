import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  LOCATION_SOURCES,
  MAP_GATES,
  MAP_PRIVACY_REQUIREMENTS,
  MAP_READY,
  MAP_TEST_STATUS,
} from '../../lib/map';

export const metadata: Metadata = {
  title: 'City / Area Operations Map · Rozora Admin Console',
};

export default function OperationsMapPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">City / Area Operations Map</h1>
        <Badge tone={MAP_READY ? 'success' : 'warning'}>
          {MAP_READY ? 'Ready · CP-88' : 'Gated · CP-88'}
        </Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-88 permits a map only when the backend provides usable location data and an approved map
        provider/configuration exists. Neither condition is met, so this screen loads no map SDK,
        tiles, third-party scripts or location payload. It documents the exact blockers instead of
        rendering a fake map or placeholder city counts.
      </p>

      <EmptyState
        title="Map canvas intentionally not rendered"
        description="No approved provider is configured and no ADMIN location endpoint exists. Clustering, loading and missing-coordinate states cannot be implemented or tested until the gates below are cleared."
      />

      <section aria-labelledby="gates-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="gates-heading" className="text-sm font-bold text-slate-900">
            Readiness gates
          </h2>
          <Badge tone="warning">
            {MAP_GATES.filter((gate) => gate.state === 'blocked').length} blocked
          </Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {MAP_GATES.map((gate) => (
            <Card key={gate.id}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{gate.label}</h3>
                <Badge tone={gate.state === 'ready' ? 'success' : 'warning'}>
                  {gate.state === 'ready' ? 'Ready' : 'Blocked'}
                </Badge>
              </div>
              <p className="mt-3 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Requirement:</span>{' '}
                {gate.requirement}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">Verified evidence:</span>{' '}
                {gate.evidence}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="sources-heading" className="mt-10">
        <h2 id="sources-heading" className="mb-3 text-sm font-bold text-slate-900">
          Location data boundaries
        </h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Stored data</th>
                <th className="px-4 py-3 font-semibold">Current exposure</th>
                <th className="px-4 py-3 font-semibold">ADMIN usable</th>
                <th className="px-4 py-3 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody>
              {LOCATION_SOURCES.map((source) => (
                <tr key={source.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{source.label}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{source.storedData}</td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-slate-700">{source.exposure}</code>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={source.adminUsable ? 'success' : 'danger'}>
                      {source.adminUsable ? 'Yes' : 'No'}
                    </Badge>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{source.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="privacy-heading" className="mt-10">
        <h2 id="privacy-heading" className="mb-3 text-sm font-bold text-slate-900">
          Privacy and access controls required before unblocking
        </h2>
        <Card>
          <ul className="grid gap-2 text-sm text-slate-700">
            {MAP_PRIVACY_REQUIREMENTS.map((requirement) => (
              <li key={requirement} className="rounded-lg bg-slate-50 px-3 py-2">
                {requirement}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-slate-500">
            Source: <code>rozora-docs/PRIVACY_AND_DATA_GOVERNANCE.md</code> — precise location is a
            restricted category, and attendance location must not be reused for unrelated profiling
            without an approved purpose.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            This page is ADMIN-gated by the console shell. The map itself makes no network request
            and loads no provider script or tile.
          </p>
        </Card>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-88 test status
          </h2>
          <Badge tone="warning">No test reported as passed</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Test</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Reason</th>
              </tr>
            </thead>
            <tbody>
              {MAP_TEST_STATUS.map((test) => (
                <tr key={test.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{test.label}</td>
                  <td className="px-4 py-3">
                    <Badge tone={test.state === 'blocked' ? 'danger' : 'neutral'}>
                      {test.state === 'blocked' ? 'Blocked' : 'Not applicable'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{test.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            <li>Approve a map provider, licence and privacy terms; add public browser config.</li>
            <li>
              Add an ADMIN-guarded aggregate city/area endpoint with counts/extents — never raw
              worker coordinates.
            </li>
            <li>
              Define city/area keys, a minimum cohort/cluster threshold, a missing-coordinate
              policy, audit logging and retention.
            </li>
            <li>
              Register the provider and endpoint in <code>src/lib/map.ts</code>, flip each gate to{' '}
              <code>ready</code>, then implement the map and clustering.
            </li>
            <li>
              Test loading, clustering, missing coordinates, empty data, 401/403 and provider
              failure before approval.
            </li>
          </ol>
        </Card>
      </section>
    </main>
  );
}
