import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  SHIFT_API_FACTS,
  SHIFT_CAPABILITIES,
  SHIFT_FILTER_TESTS,
  SHIFT_LIST_FIELDS,
  SHIFT_STATUS_MODEL,
  SHIFT_TEST_STATUS,
  SHIFT_UNBLOCK_NOTE,
  SHIFT_UNBLOCK_STEPS,
} from '../../lib/shifts';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Shift management · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'verified' | 'blocked') {
  if (state === 'pass' || state === 'verified') {
    return <Badge tone="success">{state === 'pass' ? 'Passed' : 'Verified'}</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

export default function ShiftManagementPage() {
  const shiftPermission = getPermissionDefinition('shifts.read');
  const shiftReadAvailable = isPermissionAvailable('shifts.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Shift Management</h1>
        <Badge tone="warning">Awaiting API · CP-95</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-95 requires an admin-visible shift list with status and date filters, tested end to end.
        Only employer-scoped shift routes exist; no ADMIN shift list endpoint, filter contract or
        response DTO is registered. This screen therefore renders no shift rows, filters or
        pagination controls.
      </p>

      <EmptyState
        title="Admin shift dataset unavailable"
        description="The only /api/v1/admin/* route is GET /api/v1/admin/ping. GET /api/v1/employer/shifts is EMPLOYER-only and owner-scoped, accepts no status or date query and returns no total. There is no admin-visible shift dataset to display."
      />

      <section aria-labelledby="detail-heading" className="mt-10">
        <h2 id="detail-heading" className="mb-3 text-sm font-bold text-slate-900">
          Shift detail route (CP-96)
        </h2>
        <Card>
          <p className="text-sm text-slate-600">
            A detail readiness shell exists at{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">/shifts/[shiftId]</code>. It
            is ADMIN-gated, fetches no shift data and shows only blocked lifecycle, audit and
            intervention information. The link below uses a placeholder UUID for route testing only.
          </p>
          <Link
            href="/shifts/00000000-0000-4000-8000-000000000000"
            className="mt-4 inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2"
          >
            Open detail readiness shell
          </Link>
          <p className="mt-2 text-xs text-slate-500">
            No record is looked up for this placeholder; no shift API request is made.
          </p>
        </Card>
      </section>

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">No admin shift route</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-95</th>
              </tr>
            </thead>
            <tbody>
              {SHIFT_API_FACTS.map((fact) => (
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
          Source of truth: <code>server/api/src/routes/shifts.ts</code> and{' '}
          <code>server/api/src/app.ts</code>. <code>ShiftDto</code> is local to{' '}
          <code>services/shift-service.ts</code>; it is not in <code>@rozora/shared-types</code> and{' '}
          <code>@rozora/api-client</code> has no shift list method.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-95 capabilities
          </h2>
          <Badge tone="danger">{SHIFT_CAPABILITIES.length} blocked</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Capability</th>
                <th className="px-4 py-3 font-semibold">Requested behaviour</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Reason</th>
              </tr>
            </thead>
            <tbody>
              {SHIFT_CAPABILITIES.map((capability) => (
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
          No status selector, date picker, pagination control or shift table is rendered: there is
          no endpoint to exercise them against.
        </p>
      </section>

      <section aria-labelledby="status-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="status-heading" className="text-sm font-bold text-slate-900">
            Shift status model
          </h2>
          <Badge tone="warning">No filter support</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[46rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Meaning</th>
                <th className="px-4 py-3 font-semibold">Admin filter supported</th>
              </tr>
            </thead>
            <tbody>
              {SHIFT_STATUS_MODEL.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="text-xs font-semibold text-slate-800">{entry.status}</code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{entry.meaning}</td>
                  <td className="px-4 py-3">
                    <Badge tone="neutral">No</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="fields-heading" className="mt-10">
        <h2 id="fields-heading" className="mb-3 text-sm font-bold text-slate-900">
          List field exposure policy
        </h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Field(s)</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Classification</th>
                <th className="px-4 py-3 font-semibold">Policy</th>
              </tr>
            </thead>
            <tbody>
              {SHIFT_LIST_FIELDS.map((field) => (
                <tr key={field.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {field.fields}
                    </code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{field.source}</td>
                  <td className="px-4 py-3">
                    <Badge tone={field.classification === 'financial' ? 'danger' : 'neutral'}>
                      {field.classification === 'financial'
                        ? 'Financial'
                        : field.classification === 'operational'
                          ? 'Operational'
                          : field.classification === 'content'
                            ? 'Content'
                            : 'Internal'}
                    </Badge>
                  </td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{field.policy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Schema: <code>packages/db/prisma/schema.prisma</code>. Financial fields are restricted
          data; this page reads no rows and returns no values.
        </p>
      </section>

      <section aria-labelledby="filters-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="filters-heading" className="text-sm font-bold text-slate-900">
            Filter and pagination tests
          </h2>
          <Badge tone="danger">{SHIFT_FILTER_TESTS.length} blocked</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Filter</th>
                <th className="px-4 py-3 font-semibold">Requested behaviour</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {SHIFT_FILTER_TESTS.map((test) => (
                <tr key={test.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{test.filter}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{test.requestedBehaviour}</td>
                  <td className="px-4 py-3">{stateBadge(test.state)}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{test.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-95 test status
          </h2>
          <Badge tone="warning">
            {SHIFT_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {SHIFT_TEST_STATUS.map((test) => (
                <tr key={test.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{test.label}</td>
                  <td className="px-4 py-3">{stateBadge(test.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{test.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Registry entry <code>{shiftPermission.id}</code> is currently{' '}
          <strong>{shiftReadAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {shiftPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {SHIFT_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
            {SHIFT_UNBLOCK_NOTE}
          </p>
        </Card>
      </section>
    </main>
  );
}
