import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  AUDIT_API_FACTS,
  AUDIT_CAPABILITIES,
  AUDIT_COVERAGE_GAPS,
  AUDIT_SCHEMA_FIELDS,
  AUDIT_TEST_CHECKS,
  AUDIT_TEST_STATUS,
  AUDIT_UNBLOCK_STEPS,
  WRITTEN_ACTIONS,
} from '../../lib/audit';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Admin audit log · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'covered' | 'untested' | 'blocked') {
  if (state === 'pass' || state === 'covered') {
    return <Badge tone="success">{state === 'pass' ? 'Passed' : 'Covered'}</Badge>;
  }
  if (state === 'untested') {
    return <Badge tone="warning">Untested</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

export default function AdminAuditLogPage() {
  const auditPermission = getPermissionDefinition('audit.read');
  const auditAvailable = isPermissionAvailable('audit.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Admin Audit Log</h1>
        <Badge tone="warning">Awaiting API · CP-104</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-104 requires actor, action, entity, timestamp and backend details displayed without
        editing or deleting records, with pagination and access-control tests. No audit read route
        exists (GAP-02), so this page renders no entries — and documents the schema, the three
        existing writers, and everything that is currently unaudited.
      </p>

      <EmptyState
        title="Audit log unavailable"
        description="AdminAuditLog rows are written by attendance flows only, with empty metadata and two misattributed actor types — and no endpoint returns them. There is no log to list, filter, page or inspect."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">Write-only, attendance-only</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-104</th>
              </tr>
            </thead>
            <tbody>
              {AUDIT_API_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {fact.route}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-teal-800">{fact.guard}</code>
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
          Source of truth: <code>packages/db/prisma/schema.prisma</code> and{' '}
          <code>server/api/src/routes</code>. <code>docs/FRONTEND_API_MAPPING.md</code> correctly
          marks <code>GET /api/v1/admin/audit-logs</code> as <code>MISSING_BACKEND_API</code> — this
          page closes no part of that gap by fabrication.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-104 capabilities
          </h2>
          <Badge tone="danger">{AUDIT_CAPABILITIES.length} blocked</Badge>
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
              {AUDIT_CAPABILITIES.map((capability) => (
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
          No listing, pager or edit/delete control is rendered — immutability is preserved by
          absence today, and a read-only viewer still needs the missing endpoint first.
        </p>
      </section>

      <section aria-labelledby="schema-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="schema-heading" className="text-sm font-bold text-slate-900">
            Audit schema model
          </h2>
          <Badge tone="neutral">Append-only by shape</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Field</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Exposure once routed</th>
              </tr>
            </thead>
            <tbody>
              {AUDIT_SCHEMA_FIELDS.map((field) => (
                <tr key={field.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {field.field}
                    </code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{field.type}</td>
                  <td className="max-w-md px-4 py-3 text-xs text-slate-600">{field.exposure}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Schema: <code>packages/db/prisma/schema.prisma</code> — <code>admin_audit_logs</code> has
          no <code>updatedAt</code> and <strong>no index</strong>; a paginated read needs one added
          (createdAt ordering at minimum).
        </p>
      </section>

      <section aria-labelledby="written-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="written-heading" className="text-sm font-bold text-slate-900">
            Actions actually written today
          </h2>
          <Badge tone="warning">3 of everything</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Actor / type</th>
                <th className="px-4 py-3 font-semibold">Target</th>
                <th className="px-4 py-3 font-semibold">Metadata</th>
                <th className="px-4 py-3 font-semibold">Attribution</th>
              </tr>
            </thead>
            <tbody>
              {WRITTEN_ACTIONS.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="text-xs font-semibold text-slate-800">{entry.action}</code>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {entry.actor} as <code>{entry.actorType}</code>
                  </td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-slate-600">{entry.target}</code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{entry.metadata}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{entry.attribution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Two of three writers stamp human actions as <code>SYSTEM_CRON</code>, and none records{' '}
          <em>details</em> — even a working read endpoint would surface a misleading trail until
          writers are fixed.
        </p>
      </section>

      <section aria-labelledby="coverage-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="coverage-heading" className="text-sm font-bold text-slate-900">
            Coverage gaps
          </h2>
          <Badge tone="danger">Most domains unaudited</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Domain</th>
                <th className="px-4 py-3 font-semibold">Current state</th>
                <th className="px-4 py-3 font-semibold">Required</th>
              </tr>
            </thead>
            <tbody>
              {AUDIT_COVERAGE_GAPS.map((gap) => (
                <tr key={gap.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{gap.domain}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{gap.currentState}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{gap.required}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Money movements, shift lifecycle, identity decisions, sensitive reads and admin auth all
          leave <strong>no audit rows</strong> — a viewer shipped today would mostly display an
          empty log while implying coverage that does not exist.
        </p>
      </section>

      <section aria-labelledby="tests-matrix-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-matrix-heading" className="text-sm font-bold text-slate-900">
            Pagination and access-control tests
          </h2>
          <Badge tone="warning">
            {AUDIT_TEST_CHECKS.filter((test) => test.state === 'covered').length} covered ·{' '}
            {AUDIT_TEST_CHECKS.filter((test) => test.state === 'untested').length} untested ·{' '}
            {AUDIT_TEST_CHECKS.filter((test) => test.state === 'blocked').length} blocked
          </Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Scenario</th>
                <th className="px-4 py-3 font-semibold">State</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {AUDIT_TEST_CHECKS.map((test) => (
                <tr key={test.id} className="border-b border-slate-100 last:border-0">
                  <td className="max-w-xs px-4 py-3 font-semibold text-slate-900">
                    {test.scenario}
                  </td>
                  <td className="px-4 py-3">{stateBadge(test.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{test.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          No test in the repo references <code>AdminAuditLog</code> — writer creation, contents and
          attribution are all unasserted, before pagination/access tests even become possible.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-104 test status
          </h2>
          <Badge tone="warning">
            {AUDIT_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {AUDIT_TEST_STATUS.map((test) => (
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
          Registry entry <code>{auditPermission.id}</code> is currently{' '}
          <strong>{auditAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {auditPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {AUDIT_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
