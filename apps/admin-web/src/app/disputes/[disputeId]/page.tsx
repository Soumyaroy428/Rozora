import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState, ErrorBanner } from '../../../components/ui/primitives';
import {
  DISPUTE_API_FACTS,
  DISPUTE_EVIDENCE_SOURCES,
  DISPUTE_GUARD_CHECKS,
  DISPUTE_PRESERVATION_GAPS,
  DISPUTE_REVIEW_CAPABILITIES,
  DISPUTE_REVIEW_TEST_STATUS,
  DISPUTE_REVIEW_UNBLOCK_STEPS,
  isDisputeIdShape,
} from '../../../lib/dispute-review';
import { getPermissionDefinition, isPermissionAvailable } from '../../../lib/permissions';

export const metadata: Metadata = {
  title: 'Dispute review · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'covered' | 'mismatch' | 'absent' | 'untested' | 'blocked') {
  if (state === 'pass' || state === 'covered') {
    return <Badge tone="success">{state === 'pass' ? 'Passed' : 'Covered'}</Badge>;
  }
  if (state === 'mismatch') {
    return <Badge tone="danger">Doc mismatch</Badge>;
  }
  if (state === 'absent') {
    return <Badge tone="neutral">Absent</Badge>;
  }
  if (state === 'untested') {
    return <Badge tone="warning">Untested</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

export default async function DisputeReviewPage({
  params,
}: {
  params: Promise<{ disputeId: string }>;
}) {
  const { disputeId } = await params;
  const idShapeValid = isDisputeIdShape(disputeId);
  const reviewPermission = getPermissionDefinition('disputes.detail.read');
  const resolvePermission = getPermissionDefinition('disputes.resolve.write');
  const reviewAvailable = isPermissionAvailable('disputes.detail.read');
  const resolveAvailable = isPermissionAvailable('disputes.resolve.write');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">Dispute Review</h1>
          <Badge tone="warning">Awaiting API · CP-98</Badge>
        </div>
        <Link
          href="/disputes"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
        >
          Back to dispute resolution
        </Link>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-98 requires evidence review and resolution only where the backend supports them,
        preservation of original evidence and audit trail, and tests for resolution permissions and
        history. No dispute HTTP route exists, so this page fetches nothing and renders no evidence
        values, history rows or resolution controls.
      </p>

      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Requested dispute ID
            </div>
            <code className="mt-1 block break-all text-sm font-semibold text-slate-900">
              {disputeId}
            </code>
          </div>
          <Badge tone={idShapeValid ? 'neutral' : 'danger'}>
            {idShapeValid ? 'UUID shape only' : 'Not a UUID'}
          </Badge>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Shape check only — no existence, evidence or history lookup is possible without a dispute
          read endpoint. Nothing below is dispute record data.
        </p>
      </Card>

      {!idShapeValid && (
        <div className="mb-6">
          <ErrorBanner message="The dispute ID in the URL is not UUID-shaped. No record, evidence or history request was attempted." />
        </div>
      )}

      <EmptyState
        title={idShapeValid ? 'Dispute evidence unavailable' : 'Invalid dispute ID'}
        description={
          idShapeValid
            ? 'No dispute read route exists. Evidence sources, preservation gaps and resolution guards are documented from verified code rather than fabricated from the database schema or seed fixtures.'
            : 'The route parameter is not a UUID. Correct the URL to inspect the gated review shell; no request is made in either case.'
        }
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="danger">No dispute route registered</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Claim</th>
                <th className="px-4 py-3 font-semibold">Code reality</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {DISPUTE_API_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{fact.claim}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{fact.codeReality}</td>
                  <td className="px-4 py-3">{stateBadge(fact.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Source of truth: <code>server/api/src/routes</code> and <code>server/api/src/app.ts</code>
          . Two rows of <code>docs/FRONTEND_API_MAPPING.md</code> mark dispute routes{' '}
          <strong>VERIFIED that are not registered</strong> — the same doc/code mismatch pattern as
          CP-91. Code is authoritative.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-98 capabilities
          </h2>
          <Badge tone="danger">{DISPUTE_REVIEW_CAPABILITIES.length} blocked</Badge>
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
              {DISPUTE_REVIEW_CAPABILITIES.map((capability) => (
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
          The existing <code>/disputes</code> resolution form is already gated: it renders only when
          the backend route exists and sends no request while the registry marks the endpoint{' '}
          <code>{resolveAvailable ? 'available' : 'unregistered'}</code>.
        </p>
      </section>

      <section aria-labelledby="evidence-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="evidence-heading" className="text-sm font-bold text-slate-900">
            Evidence sources
          </h2>
          <Badge tone="warning">Persisted but unreadable</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Evidence</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Written by</th>
                <th className="px-4 py-3 font-semibold">Reviewable</th>
                <th className="px-4 py-3 font-semibold">Note</th>
              </tr>
            </thead>
            <tbody>
              {DISPUTE_EVIDENCE_SOURCES.map((source) => (
                <tr key={source.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {source.evidence}
                    </code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{source.source}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{source.writtenBy}</td>
                  <td className="px-4 py-3">{stateBadge(source.reviewState)}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{source.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Two schema columns (<code>proposedWagePaise</code>, <code>resolutionNote</code>) have{' '}
          <strong>no writer</strong> and must not appear as evidence. Selfie access keeps the CP-97
          gap: the read route signs any known <code>attendance-selfies/</code> key without booking
          ownership or audit.
        </p>
      </section>

      <section aria-labelledby="preservation-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="preservation-heading" className="text-sm font-bold text-slate-900">
            Evidence and audit preservation
          </h2>
          <Badge tone="danger">{DISPUTE_PRESERVATION_GAPS.length} gaps</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Gap</th>
                <th className="px-4 py-3 font-semibold">Requirement</th>
                <th className="px-4 py-3 font-semibold">Current state</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {DISPUTE_PRESERVATION_GAPS.map((gap) => (
                <tr key={gap.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{gap.gap}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{gap.requirement}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{gap.currentState}</td>
                  <td className="px-4 py-3">{stateBadge(gap.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Opening a dispute overwrites the booking status with no record of the previous value, and
          audit rows carry no metadata — resolution decisions are not reconstructable from the trail
          today.
        </p>
      </section>

      <section aria-labelledby="guards-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="guards-heading" className="text-sm font-bold text-slate-900">
            Resolution permissions and transitions
          </h2>
          <Badge tone="warning">
            {DISPUTE_GUARD_CHECKS.filter((check) => check.state === 'untested').length} untested ·{' '}
            {DISPUTE_GUARD_CHECKS.filter((check) => check.state === 'blocked').length} blocked
          </Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Expected</th>
                <th className="px-4 py-3 font-semibold">Code evidence</th>
                <th className="px-4 py-3 font-semibold">Test</th>
                <th className="px-4 py-3 font-semibold">Test evidence</th>
              </tr>
            </thead>
            <tbody>
              {DISPUTE_GUARD_CHECKS.map((check) => (
                <tr key={check.id} className="border-b border-slate-100 last:border-0">
                  <td className="max-w-xs px-4 py-3 font-semibold text-slate-900">{check.guard}</td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-slate-700">{check.expected}</code>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {check.codeEvidence}
                  </td>
                  <td className="px-4 py-3">{stateBadge(check.state)}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {check.testEvidence}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Only the open → resolve happy path is covered. Guards exist in{' '}
          <code>services/attendance-service.ts</code>, but permission and history tests cannot run
          without registered routes.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-98 test status
          </h2>
          <Badge tone="warning">
            {DISPUTE_REVIEW_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {DISPUTE_REVIEW_TEST_STATUS.map((test) => (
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
          Registry entries <code>{reviewPermission.id}</code> and{' '}
          <code>{resolvePermission.id}</code> are currently{' '}
          <strong>{reviewAvailable ? 'available' : 'unregistered'}</strong> and{' '}
          <strong>{resolveAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {reviewPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {DISPUTE_REVIEW_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
