import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  WORKER_API_FACTS,
  WORKER_CAPABILITIES,
  WORKER_DATA_FIELDS,
  WORKER_PERMISSION_CHECKS,
  WORKER_TEST_STATUS,
  WORKER_UNBLOCK_STEPS,
} from '../../lib/workers';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Worker management · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'verified' | 'blocked' | 'not-applicable') {
  if (state === 'pass' || state === 'verified') {
    return <Badge tone="success">{state === 'pass' ? 'Passed' : 'Verified'}</Badge>;
  }
  if (state === 'blocked') {
    return <Badge tone="danger">Blocked</Badge>;
  }
  return <Badge tone="neutral">Not applicable</Badge>;
}

export default function WorkerManagementPage() {
  const workerPermission = getPermissionDefinition('workers.read');
  const workerReadAvailable = isPermissionAvailable('workers.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Worker Management</h1>
        <Badge tone="warning">Awaiting API · CP-92</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-92 requires a worker list with search, filters and pagination backed by the admin API,
        plus masking of sensitive fields. No ADMIN worker endpoint or response DTO is registered, so
        this screen sends no worker request, renders no rows and does not fake search, filter or
        pagination behaviour.
      </p>

      <EmptyState
        title="Worker dataset unavailable"
        description="The only registered /api/v1/admin/* route is GET /api/v1/admin/ping. There is no worker list endpoint, response DTO or query contract, so list, search, filter, pagination, masking and role-restriction tests remain blocked."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">No worker list route</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-92</th>
              </tr>
            </thead>
            <tbody>
              {WORKER_API_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {fact.route}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <code className="text-xs text-teal-800">{fact.guard}</code>
                  </td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-slate-600">{fact.verifiedIn}</code>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{fact.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Source of truth: <code>server/api/src/app.ts</code> registrations and the route files
          above. <code>@rozora/api-client</code> exposes only a generic <code>HttpClient</code> and{' '}
          <code>@rozora/shared-types</code> defines no worker DTO.
        </p>
      </section>

      <section aria-labelledby="fields-heading" className="mt-10">
        <h2 id="fields-heading" className="mb-3 text-sm font-bold text-slate-900">
          Stored worker fields and required handling
        </h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[58rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Stored fields</th>
                <th className="px-4 py-3 font-semibold">Current exposure</th>
                <th className="px-4 py-3 font-semibold">Required handling</th>
                <th className="px-4 py-3 font-semibold">Classification</th>
              </tr>
            </thead>
            <tbody>
              {WORKER_DATA_FIELDS.map((field) => (
                <tr key={field.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{field.source}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{field.storedFields}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {field.currentExposure}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {field.requiredHandling}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={field.sensitive ? 'danger' : 'neutral'}>
                      {field.sensitive ? 'Restricted' : 'Operational'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Schema: <code>packages/db/prisma/schema.prisma</code>. Raw Aadhaar and PAN are not stored
          in these tables; only a dedupe hash and a PAN-verified boolean exist. This page reads no
          rows and returns no values.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-92 capabilities
          </h2>
          <Badge tone="danger">
            {WORKER_CAPABILITIES.filter((capability) => capability.state === 'blocked').length}{' '}
            blocked
          </Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[48rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Capability</th>
                <th className="px-4 py-3 font-semibold">Requested behaviour</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Reason</th>
              </tr>
            </thead>
            <tbody>
              {WORKER_CAPABILITIES.map((capability) => (
                <tr key={capability.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{capability.label}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {capability.requestedBehaviour}
                  </td>
                  <td className="px-4 py-3">{stateBadge(capability.state)}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{capability.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Search, filter and pagination controls are intentionally not rendered: producing a
          client-side result from invented data would misrepresent an unavailable API.
        </p>
      </section>

      <section aria-labelledby="detail-heading" className="mt-10">
        <h2 id="detail-heading" className="mb-3 text-sm font-bold text-slate-900">
          Worker detail route (CP-93)
        </h2>
        <Card>
          <p className="text-sm text-slate-600">
            A detail readiness shell exists at{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">/workers/[workerId]</code>.
            It is ADMIN-gated, fetches no worker data and shows only blocked profile, document
            status, review evidence and signed-URL controls. The link below uses a placeholder UUID
            for route testing only.
          </p>
          <Link
            href="/workers/00000000-0000-4000-8000-000000000000"
            className="mt-4 inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2"
          >
            Open detail readiness shell
          </Link>
          <p className="mt-2 text-xs text-slate-500">
            No record is looked up for this placeholder; no worker API request is made.
          </p>
        </Card>
      </section>

      <section aria-labelledby="permissions-heading" className="mt-10">
        <h2 id="permissions-heading" className="mb-3 text-sm font-bold text-slate-900">
          Permission checks
        </h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Check</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {WORKER_PERMISSION_CHECKS.map((check) => (
                <tr key={check.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{check.label}</td>
                  <td className="px-4 py-3">{stateBadge(check.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{check.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Registry entry <code>{workerPermission.id}</code> is currently{' '}
          <strong>{workerReadAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {workerPermission.verifiedIn}.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          Tenant note: the codebase has no tenant/organization model. The existing isolation test
          verifies cross-employer store IDOR (403), not worker-list tenancy; the worker list must be
          ADMIN-only and audited.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-92 test status
          </h2>
          <Badge tone="warning">
            {WORKER_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
          </Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Test</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {WORKER_TEST_STATUS.map((test) => (
                <tr key={test.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{test.label}</td>
                  <td className="px-4 py-3">{stateBadge(test.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{test.evidence}</td>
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
            {WORKER_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
