import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  PAYMENT_API_FACTS,
  PAYMENT_CAPABILITIES,
  PAYMENT_DOC_MISMATCHES,
  PAYMENT_TEST_STATUS,
  PAYMENT_UNBLOCK_STEPS,
  PAYOUT_STATUS_MODEL,
  PROVIDER_REFERENCE_POLICY,
  STATUS_CONSISTENCY_TESTS,
} from '../../lib/payments';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Payment operations · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'covered' | 'mismatch' | 'correct' | 'untested' | 'blocked') {
  if (state === 'pass' || state === 'covered' || state === 'correct') {
    return (
      <Badge tone="success">
        {state === 'pass' ? 'Passed' : state === 'covered' ? 'Covered' : 'Correct'}
      </Badge>
    );
  }
  if (state === 'mismatch') {
    return <Badge tone="danger">Doc mismatch</Badge>;
  }
  if (state === 'untested') {
    return <Badge tone="warning">Untested</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

function exposureBadge(exposure: 'display' | 'mask' | 'internal' | 'never') {
  if (exposure === 'display') return <Badge tone="neutral">Display</Badge>;
  if (exposure === 'mask') return <Badge tone="warning">Mask</Badge>;
  if (exposure === 'internal') return <Badge tone="neutral">Internal</Badge>;
  return <Badge tone="danger">Never</Badge>;
}

export default function PaymentOperationsPage() {
  const paymentsPermission = getPermissionDefinition('payments.read');
  const paymentsAvailable = isPermissionAvailable('payments.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Payment Operations</h1>
        <Badge tone="warning">Awaiting API · CP-99</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-99 requires payment records with provider references, without exposing secrets or full
        payment credentials, with status-consistency tests. No ADMIN payment read route exists, so
        this page renders no records, gateway IDs, status badges from data or freshness claims.
      </p>

      <EmptyState
        title="Payment records unavailable"
        description="The only ADMIN payment route is the ping endpoint. Pay-ins surface as ledger transactions after webhook settlement, top-up orders are never persisted, and payout rows are only created by a test-only enqueue path — there is no payment feed to display."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">EMPLOYER + webhooks only</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-99</th>
              </tr>
            </thead>
            <tbody>
              {PAYMENT_API_FACTS.map((fact) => (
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
          Source of truth: <code>server/api/src/routes</code> and <code>server/api/src/app.ts</code>
          . Webhooks verify <code>x-webhook-signature</code> with timing-safe HMAC and reject
          forgeries with 401 <code>WEBHOOK_SIGNATURE_INVALID</code>.
        </p>
      </section>

      <section aria-labelledby="doc-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="doc-heading" className="text-sm font-bold text-slate-900">
            Documentation vs code
          </h2>
          <Badge tone="danger">
            {PAYMENT_DOC_MISMATCHES.filter((row) => row.state === 'mismatch').length} mismatches
          </Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Doc claim</th>
                <th className="px-4 py-3 font-semibold">Code reality</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {PAYMENT_DOC_MISMATCHES.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 last:border-0">
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{row.claim}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{row.codeReality}</td>
                  <td className="px-4 py-3">{stateBadge(row.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          <code>docs/FRONTEND_API_MAPPING.md</code> marks the worker withdraw route{' '}
          <strong>VERIFIED although it is not registered</strong>, and the top-up path row omits
          that the real URL is <code>/api/v1/wallet/topup</code>. Code is authoritative.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-99 capabilities
          </h2>
          <Badge tone="danger">{PAYMENT_CAPABILITIES.length} blocked</Badge>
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
              {PAYMENT_CAPABILITIES.map((capability) => (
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
          Key finding: <strong>enqueuePayout has no production caller</strong> and{' '}
          <code>initiateTopup</code> persists nothing — the overview must not imply payout or order
          history that the backend never stores.
        </p>
      </section>

      <section aria-labelledby="exposure-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="exposure-heading" className="text-sm font-bold text-slate-900">
            Provider reference exposure policy
          </h2>
          <Badge tone="warning">No secrets in any DTO</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Field(s)</th>
                <th className="px-4 py-3 font-semibold">Exposure</th>
                <th className="px-4 py-3 font-semibold">Rationale</th>
              </tr>
            </thead>
            <tbody>
              {PROVIDER_REFERENCE_POLICY.map((policy) => (
                <tr key={policy.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {policy.field}
                    </code>
                  </td>
                  <td className="px-4 py-3">{exposureBadge(policy.exposure)}</td>
                  <td className="max-w-md px-4 py-3 text-xs text-slate-600">{policy.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Secrets (<code>CASHFREE_WEBHOOK_SECRET</code>, <code>RAZORPAY_WEBHOOK_SECRET</code>, JWT
          keys, <code>MSG91_AUTH_KEY</code>) are env-only in <code>config/env.ts</code> and never
          serialized. This page renders none of them — the policy above is the only payment content.
        </p>
      </section>

      <section aria-labelledby="statuses-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="statuses-heading" className="text-sm font-bold text-slate-900">
            Payout status model
          </h2>
          <Badge tone="warning">Webhook-driven, partly untested</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Written by</th>
                <th className="px-4 py-3 font-semibold">Fields</th>
                <th className="px-4 py-3 font-semibold">Test</th>
              </tr>
            </thead>
            <tbody>
              {PAYOUT_STATUS_MODEL.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="text-xs font-semibold text-slate-800">{entry.status}</code>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{entry.writtenBy}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{entry.fields}</td>
                  <td className="px-4 py-3">{stateBadge(entry.testState)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          All transitions are written by <code>PayoutService.handlePayoutWebhook</code>. Only the
          success path is covered by tests; <code>FAILED</code>, <code>REVERSED</code> and{' '}
          <code>PENDING → PROCESSING</code> have no test coverage.
        </p>
      </section>

      <section aria-labelledby="consistency-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="consistency-heading" className="text-sm font-bold text-slate-900">
            Status consistency tests
          </h2>
          <Badge tone="warning">
            {STATUS_CONSISTENCY_TESTS.filter((test) => test.state === 'covered').length} covered ·{' '}
            {STATUS_CONSISTENCY_TESTS.filter((test) => test.state !== 'covered').length} not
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
              {STATUS_CONSISTENCY_TESTS.map((test) => (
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
          Covered tests require Postgres + Redis and run in CI (authoritative locally). End-to-end
          display consistency stays blocked until a read endpoint exists.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-99 test status
          </h2>
          <Badge tone="warning">
            {PAYMENT_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {PAYMENT_TEST_STATUS.map((test) => (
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
          Registry entry <code>{paymentsPermission.id}</code> is currently{' '}
          <strong>{paymentsAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {paymentsPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {PAYMENT_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
