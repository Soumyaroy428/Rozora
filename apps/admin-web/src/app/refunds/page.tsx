import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  ADJUSTMENT_GAPS,
  REFUND_API_FACTS,
  REFUND_CAPABILITIES,
  REFUND_MECHANICS,
  REFUND_SAFEGUARDS,
  REFUND_TEST_CHECKS,
  REFUND_TEST_STATUS,
  REFUND_UNBLOCK_STEPS,
} from '../../lib/refunds';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Refunds and adjustments · Rozora Admin Console',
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

export default function RefundAdjustmentPage() {
  const refundsPermission = getPermissionDefinition('refunds.write');
  const refundsAvailable = isPermissionAvailable('refunds.write');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Refund and Adjustment Actions</h1>
        <Badge tone="warning">Awaiting API · CP-102</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-102 requires only explicit backend actions and permissions, confirmation plus reason, an
        immutable audit result, and idempotency/failure tests. No ADMIN refund or adjustment action
        exists — refunds happen only as an employer-cancel side effect — so this page renders no
        money-moving controls, amounts or results.
      </p>

      <EmptyState
        title="Money actions unavailable"
        description="There is no ADMIN refund or adjustment endpoint, no confirmation/reason contract, and money services write no audit rows. The only refund path is the EMPLOYER shift-cancel flow documented below."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">Employer cancel only</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-102</th>
              </tr>
            </thead>
            <tbody>
              {REFUND_API_FACTS.map((fact) => (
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
          Source of truth: <code>server/api/src/routes/shifts.ts</code>,{' '}
          <code>services/shift-service.ts</code>, <code>services/escrow-service.ts</code>. The word
          &ldquo;adjust&rdquo; appears nowhere in server or packages source.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-102 capabilities
          </h2>
          <Badge tone="danger">{REFUND_CAPABILITIES.length} blocked</Badge>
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
              {REFUND_CAPABILITIES.map((capability) => (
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
          No execute button is rendered — deliberately: a money-moving control without a backend
          route, confirmation and audit would be the exact failure CP-102 exists to prevent.
        </p>
      </section>

      <section aria-labelledby="mechanics-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="mechanics-heading" className="text-sm font-bold text-slate-900">
            Existing refund mechanics (employer cancel)
          </h2>
          <Badge tone="warning">Service-internal, not admin-usable</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Step</th>
                <th className="px-4 py-3 font-semibold">Detail</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {REFUND_MECHANICS.map((mechanic) => (
                <tr key={mechanic.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{mechanic.step}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{mechanic.detail}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{mechanic.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          The mechanics are sound where tested (balanced commit, replay-safe key) but the action is
          employer-scoped, reason-free, audit-free, and its insufficient-escrow failure leaks as a
          500 — none of which an admin console may reuse as-is.
        </p>
      </section>

      <section aria-labelledby="adjustments-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="adjustments-heading" className="text-sm font-bold text-slate-900">
            Adjustment gaps
          </h2>
          <Badge tone="danger">Concept absent</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Area</th>
                <th className="px-4 py-3 font-semibold">Current state</th>
                <th className="px-4 py-3 font-semibold">Required</th>
              </tr>
            </thead>
            <tbody>
              {ADJUSTMENT_GAPS.map((gap) => (
                <tr key={gap.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{gap.area}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{gap.currentState}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{gap.required}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Sharpest gap: <code>TRANSFER_REVERSED</code> flips payout status with{' '}
          <strong>no compensating ledger entry</strong> — a reversed payout can leave the{' '}
          <code>UPI_PAYOUT</code> debit standing. Corrections must come from an explicit adjustment
          flow, never silent balance edits (CP-101).
        </p>
      </section>

      <section aria-labelledby="safeguards-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="safeguards-heading" className="text-sm font-bold text-slate-900">
            Required safeguards
          </h2>
          <Badge tone="danger">{REFUND_SAFEGUARDS.length} required</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Control</th>
                <th className="px-4 py-3 font-semibold">Requirement</th>
                <th className="px-4 py-3 font-semibold">Current state</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {REFUND_SAFEGUARDS.map((safeguard) => (
                <tr key={safeguard.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{safeguard.control}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {safeguard.requirement}
                  </td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">
                    {safeguard.currentState}
                  </td>
                  <td className="px-4 py-3">{stateBadge(safeguard.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Until these exist server-side, the frontend correctly offers no execute path at all — not
          even a disabled-looking form that implies an action.
        </p>
      </section>

      <section aria-labelledby="tests-matrix-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-matrix-heading" className="text-sm font-bold text-slate-900">
            Idempotency and failure tests
          </h2>
          <Badge tone="warning">
            {REFUND_TEST_CHECKS.filter((test) => test.state === 'covered').length} covered ·{' '}
            {REFUND_TEST_CHECKS.filter((test) => test.state === 'untested').length} untested ·{' '}
            {REFUND_TEST_CHECKS.filter((test) => test.state === 'blocked').length} blocked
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
              {REFUND_TEST_CHECKS.map((test) => (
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
          Happy paths and the hold-side 402 are covered in CI (Postgres + Redis). The refund-side
          failure branches — replay, insufficient escrow, double-cancel, reversal correction — are
          not asserted anywhere.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-102 test status
          </h2>
          <Badge tone="warning">
            {REFUND_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {REFUND_TEST_STATUS.map((test) => (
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
          Registry entry <code>{refundsPermission.id}</code> is currently{' '}
          <strong>{refundsAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {refundsPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {REFUND_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
