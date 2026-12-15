import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  BALANCE_SAFETY_FACTS,
  DRIFT_FIELDS,
  MATCHING_KEYS,
  MISSING_MISMATCH_TESTS,
  RECONCILIATION_API_FACTS,
  RECONCILIATION_CAPABILITIES,
  RECONCILIATION_TEST_STATUS,
  RECONCILIATION_UNBLOCK_STEPS,
} from '../../lib/reconciliation';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Reconciliation · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'verified' | 'covered' | 'untested' | 'blocked') {
  if (state === 'pass' || state === 'verified' || state === 'covered') {
    return (
      <Badge tone="success">
        {state === 'pass' ? 'Passed' : state === 'verified' ? 'Verified' : 'Covered'}
      </Badge>
    );
  }
  if (state === 'untested') {
    return <Badge tone="warning">Untested</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

export default function ReconciliationViewPage() {
  const reconciliationPermission = getPermissionDefinition('reconciliation.read');
  const reconciliationAvailable = isPermissionAvailable('reconciliation.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Reconciliation</h1>
        <Badge tone="warning">Awaiting API · CP-101</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-101 requires backend reconciliation results and unmatched states shown if available,
        balances never silently altered, and missing/mismatched display tested. No reconciliation
        run, result store or read route exists — only a service-only drift audit — so this page
        renders no results, drift figures or run state.
      </p>

      <EmptyState
        title="Reconciliation results unavailable"
        description="LedgerService.auditAccount can compute per-account drift on demand, but no HTTP route, scheduled run or persisted result exposes it. There is no matched/unmatched dataset to display, and this page alters no balance."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">Drift audit is service-only</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-101</th>
              </tr>
            </thead>
            <tbody>
              {RECONCILIATION_API_FACTS.map((fact) => (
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
          Source of truth: <code>packages/db/src/ledger-service.ts</code> and{' '}
          <code>server/api/src/routes</code>. No reconciliation model or enum exists in{' '}
          <code>schema.prisma</code>, and no cron/job runs reconciliation.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-101 capabilities
          </h2>
          <Badge tone="danger">{RECONCILIATION_CAPABILITIES.length} blocked</Badge>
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
              {RECONCILIATION_CAPABILITIES.map((capability) => (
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
          Key finding: <strong>drift is computable but unreachable</strong> —{' '}
          <code>auditAccount</code> has test callers only. Showing a &ldquo;balanced&rdquo; badge
          without a payload would fabricate assurance.
        </p>
      </section>

      <section aria-labelledby="drift-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="drift-heading" className="text-sm font-bold text-slate-900">
            Drift audit model
          </h2>
          <Badge tone="warning">auditAccount fields</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Field</th>
                <th className="px-4 py-3 font-semibold">Computation</th>
                <th className="px-4 py-3 font-semibold">Exposure once routed</th>
              </tr>
            </thead>
            <tbody>
              {DRIFT_FIELDS.map((field) => (
                <tr key={field.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {field.field}
                    </code>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{field.computation}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{field.exposure}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          All amounts are BigInt paise; any future DTO must serialize them as strings (the EMPLOYER
          balance read narrows via <code>Number(...)</code> — see CP-100).
        </p>
      </section>

      <section aria-labelledby="matching-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="matching-heading" className="text-sm font-bold text-slate-900">
            Matching keys (de-facto matching)
          </h2>
          <Badge tone="neutral">Idempotency-key based</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Reference type</th>
                <th className="px-4 py-3 font-semibold">Idempotency key</th>
                <th className="px-4 py-3 font-semibold">referenceId</th>
                <th className="px-4 py-3 font-semibold">Written by</th>
              </tr>
            </thead>
            <tbody>
              {MATCHING_KEYS.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="text-xs font-semibold text-slate-800">
                      {entry.referenceType}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-slate-600">
                      {entry.idempotencyKeyPattern}
                    </code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{entry.referenceIdIs}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{entry.writtenBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Duplicate gateway events replay against these keys instead of double-applying — that is
          the only mismatch absorption today. No unmatched-event store persists the rejects.
        </p>
      </section>

      <section aria-labelledby="safety-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="safety-heading" className="text-sm font-bold text-slate-900">
            Balance safety
          </h2>
          <Badge tone="success">Never silently altered</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Control</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {BALANCE_SAFETY_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{fact.control}</td>
                  <td className="px-4 py-3">{stateBadge(fact.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{fact.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Drift, if it ever occurred, would persist until an explicit balanced correction — the
          audit never &ldquo;fixes&rdquo; a balance and neither does this page. Adjustment actions
          are CP-102 scope and stay backend-gated.
        </p>
      </section>

      <section aria-labelledby="tests-matrix-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-matrix-heading" className="text-sm font-bold text-slate-900">
            Missing / mismatched record tests
          </h2>
          <Badge tone="warning">
            {MISSING_MISMATCH_TESTS.filter((test) => test.state === 'covered').length} covered ·{' '}
            {MISSING_MISMATCH_TESTS.filter((test) => test.state === 'untested').length} untested ·{' '}
            {MISSING_MISMATCH_TESTS.filter((test) => test.state === 'blocked').length} blocked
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
              {MISSING_MISMATCH_TESTS.map((test) => (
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
          Zero-drift assertions exist (3 expectations, CI with Postgres + Redis); nonzero drift,
          missing-account and empty-account branches are untested, and display tests are blocked
          until an endpoint exists.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-101 test status
          </h2>
          <Badge tone="warning">
            {RECONCILIATION_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {RECONCILIATION_TEST_STATUS.map((test) => (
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
          Registry entry <code>{reconciliationPermission.id}</code> is currently{' '}
          <strong>{reconciliationAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {reconciliationPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {RECONCILIATION_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
