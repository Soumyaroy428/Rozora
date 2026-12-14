import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState, ErrorBanner } from '../../../../components/ui/primitives';
import {
  WORKER_DECISION_ACTIONS,
  WORKER_DECISION_AUDIT,
  WORKER_DECISION_CONTROLS,
  WORKER_DECISION_TEST_STATUS,
  WORKER_DECISION_UNBLOCK_STEPS,
  WORKER_REASON_CODES,
} from '../../../../lib/worker-actions';
import { isWorkerIdShape } from '../../../../lib/worker-detail';
import { getPermissionDefinition, isPermissionAvailable } from '../../../../lib/permissions';

export const metadata: Metadata = {
  title: 'Worker verification decisions · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'verified' | 'blocked') {
  if (state === 'pass' || state === 'verified') {
    return <Badge tone="success">{state === 'pass' ? 'Passed' : 'Verified'}</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

export default async function WorkerReviewPage({
  params,
}: {
  params: Promise<{ workerId: string }>;
}) {
  const { workerId } = await params;
  const idShapeValid = isWorkerIdShape(workerId);
  const decisionPermission = getPermissionDefinition('workers.verify.write');
  const decisionAvailable = isPermissionAvailable('workers.verify.write');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">Worker Verification Decisions</h1>
          <Badge tone="warning">Awaiting API · CP-94</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/workers/${encodeURIComponent(workerId)}`}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            Worker detail
          </Link>
          <Link
            href="/workers"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            Worker readiness
          </Link>
        </div>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-94 permits only backend-supported review decisions and reason codes, with audit history
        preserved and approve/reject/resubmit flows tested. No ADMIN decision route, reason
        catalogue or resubmission flow exists, so this page renders no action controls and sends no
        decision request.
      </p>

      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Requested worker ID
            </div>
            <code className="mt-1 block break-all text-sm font-semibold text-slate-900">
              {workerId}
            </code>
          </div>
          <Badge tone={idShapeValid ? 'neutral' : 'danger'}>
            {idShapeValid ? 'UUID shape only' : 'Not a UUID'}
          </Badge>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Shape check only — no worker lookup, decision or audit write is possible without an ADMIN
          decision endpoint.
        </p>
      </Card>

      {!idShapeValid && (
        <div className="mb-6">
          <ErrorBanner message="The worker ID in the URL is not UUID-shaped. No decision or audit request was attempted." />
        </div>
      )}

      <EmptyState
        title={idShapeValid ? 'Verification decisions unavailable' : 'Invalid worker ID'}
        description={
          idShapeValid
            ? 'No ADMIN worker verification-decision endpoint exists. Approve, reject and resubmit are documented as blocked capabilities instead of rendered as dead controls.'
            : 'The route parameter is not a UUID. Correct the URL to inspect the gated decision shell; no request is made in either case.'
        }
      />

      <section aria-labelledby="actions-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="actions-heading" className="text-sm font-bold text-slate-900">
            CP-94 decision actions
          </h2>
          <Badge tone="danger">{WORKER_DECISION_ACTIONS.length} blocked</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Required behaviour</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {WORKER_DECISION_ACTIONS.map((action) => (
                <tr key={action.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{action.label}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{action.requiredBehaviour}</td>
                  <td className="px-4 py-3">{stateBadge(action.state)}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{action.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Only backend-supported decisions may be implemented. No approve/reject/resubmit button is
          rendered because no endpoint accepts a decision for a target worker.
        </p>
      </section>

      <section aria-labelledby="reasons-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="reasons-heading" className="text-sm font-bold text-slate-900">
            Reason codes
          </h2>
          <Badge tone="warning">No admin catalogue</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Code / value</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Meaning</th>
                <th className="px-4 py-3 font-semibold">Admin-selectable</th>
              </tr>
            </thead>
            <tbody>
              {WORKER_REASON_CODES.map((reason) => (
                <tr key={reason.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {reason.code}
                    </code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{reason.source}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{reason.meaning}</td>
                  <td className="px-4 py-3">
                    <Badge tone="neutral">No</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Provider rejection strings cannot be reused as ADMIN review reasons. A decision flow needs
          its own versioned catalogue, request schema and persisted reason code.
        </p>
      </section>

      <section aria-labelledby="audit-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="audit-heading" className="text-sm font-bold text-slate-900">
            Audit history preservation
          </h2>
          <Badge tone="danger">No KYC audit entries</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Field</th>
                <th className="px-4 py-3 font-semibold">Requirement</th>
                <th className="px-4 py-3 font-semibold">Current state</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {WORKER_DECISION_AUDIT.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {entry.field}
                    </code>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{entry.requirement}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {entry.currentState}
                  </td>
                  <td className="px-4 py-3">{stateBadge(entry.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          <code>AdminAuditLog</code> exists in <code>packages/db/prisma/schema.prisma</code>. Today
          only <code>AttendanceService</code> writes to it; KYC decisions must append inside the
          same transaction as the status change and never overwrite prior entries.
        </p>
      </section>

      <section aria-labelledby="controls-heading" className="mt-10">
        <h2 id="controls-heading" className="mb-3 text-sm font-bold text-slate-900">
          Decision controls
        </h2>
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
              {WORKER_DECISION_CONTROLS.map((control) => (
                <tr key={control.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{control.label}</td>
                  <td className="px-4 py-3">{stateBadge(control.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{control.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Registry entry <code>{decisionPermission.id}</code> is currently{' '}
          <strong>{decisionAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {decisionPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-94 test status
          </h2>
          <Badge tone="warning">
            {WORKER_DECISION_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {WORKER_DECISION_TEST_STATUS.map((test) => (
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
            {WORKER_DECISION_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
