import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  NO_INVENTION_RULES,
  REVIEW_STATE_FACTS,
  RISK_API_FACTS,
  RISK_CAPABILITIES,
  RISK_TEST_CHECKS,
  RISK_TEST_STATUS,
  RISK_UNBLOCK_STEPS,
  SIGNAL_INVENTORY,
} from '../../lib/risk';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Fraud and risk review · Rozora Admin Console',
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

export default function FraudRiskReviewPage() {
  const riskPermission = getPermissionDefinition('risk.read');
  const riskAvailable = isPermissionAvailable('risk.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Fraud / Risk Review Queue</h1>
        <Badge tone="warning">Awaiting API · CP-103</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-103 requires displaying only backend-generated risk flags and explanations, inventing no
        risk scores or automated frontend decisions, with queue-filter and review-state tests. The
        backend generates no risk flags at all, so this page renders no queue, scores or decisions —
        and documents the near-miss signals that must not be promoted into one.
      </p>

      <EmptyState
        title="Risk queue unavailable"
        description="No flag is generated, persisted or exposed anywhere in the backend. reliabilityScore, the premium trust gate, KYC state and suspension enforcement exist, but none is a fraud signal with an explanation — and this page invents none."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">No flag generation</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-103</th>
              </tr>
            </thead>
            <tbody>
              {RISK_API_FACTS.map((fact) => (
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
          Source of truth: <code>server/api/src/routes</code>,{' '}
          <code>packages/db/prisma/schema.prisma</code>. The words risk/fraud/flag have zero hits in
          non-test server source — there is no flag model to display.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-103 capabilities
          </h2>
          <Badge tone="danger">{RISK_CAPABILITIES.length} blocked</Badge>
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
              {RISK_CAPABILITIES.map((capability) => (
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
          No queue table, filter bar or review action is rendered: there is no flag dataset behind
          them, and building one client-side would invent the very judgements CP-103 forbids.
        </p>
      </section>

      <section aria-labelledby="signals-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="signals-heading" className="text-sm font-bold text-slate-900">
            Signal inventory (do-not-invent)
          </h2>
          <Badge tone="warning">Near-misses, not flags</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Signal</th>
                <th className="px-4 py-3 font-semibold">Backend-generated</th>
                <th className="px-4 py-3 font-semibold">ADMIN-exposed</th>
                <th className="px-4 py-3 font-semibold">Frontend rule</th>
              </tr>
            </thead>
            <tbody>
              {SIGNAL_INVENTORY.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{row.signal}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {row.backendGenerated}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{row.adminExposed}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{row.frontendRule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Sharpest trap: <code>reliabilityScore</code> looks like a risk input, but it is a
          service-internal attendance metric with <strong>no admin DTO</strong> and a booking
          eligibility gate — not an explanation-bearing fraud flag.
        </p>
      </section>

      <section aria-labelledby="rules-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="rules-heading" className="text-sm font-bold text-slate-900">
            No-invention rules
          </h2>
          <Badge tone="neutral">Display-only contract</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Rule</th>
                <th className="px-4 py-3 font-semibold">Rationale</th>
              </tr>
            </thead>
            <tbody>
              {NO_INVENTION_RULES.map((rule) => (
                <tr key={rule.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{rule.rule}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{rule.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="review-state-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="review-state-heading" className="text-sm font-bold text-slate-900">
            Review state reality
          </h2>
          <Badge tone="danger">No risk states exist</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">State</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {REVIEW_STATE_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {fact.state}
                    </code>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{fact.source}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{fact.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          <code>suspendedUntil</code> is the closest thing to an enforcement state — read at booking
          and session time (403 <code>ACCOUNT_SUSPENDED</code>) but <strong>never written</strong>{' '}
          by any code path.
        </p>
      </section>

      <section aria-labelledby="tests-matrix-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-matrix-heading" className="text-sm font-bold text-slate-900">
            Queue-filter and review-state tests
          </h2>
          <Badge tone="warning">
            {RISK_TEST_CHECKS.filter((test) => test.state === 'covered').length} covered ·{' '}
            {RISK_TEST_CHECKS.filter((test) => test.state === 'untested').length} untested ·{' '}
            {RISK_TEST_CHECKS.filter((test) => test.state === 'blocked').length} blocked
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
              {RISK_TEST_CHECKS.map((test) => (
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
          Only reliability adjustments are covered (service-level, CI). Flag generation, queue
          filters and review transitions have nothing to run against.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-103 test status
          </h2>
          <Badge tone="warning">
            {RISK_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {RISK_TEST_STATUS.map((test) => (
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
          Registry entry <code>{riskPermission.id}</code> is currently{' '}
          <strong>{riskAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {riskPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {RISK_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
