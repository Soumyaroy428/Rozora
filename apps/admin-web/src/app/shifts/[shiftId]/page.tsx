import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState, ErrorBanner } from '../../../components/ui/primitives';
import {
  SHIFT_AUDIT_REQUIREMENTS,
  SHIFT_DETAIL_TEST_STATUS,
  SHIFT_DETAIL_UNBLOCK_STEPS,
  SHIFT_INTERVENTION_ACTIONS,
  SHIFT_LIFECYCLE_STAGES,
  SHIFT_TRANSITION_CHECKS,
  isShiftIdShape,
} from '../../../lib/shift-detail';
import { getPermissionDefinition, isPermissionAvailable } from '../../../lib/permissions';

export const metadata: Metadata = {
  title: 'Shift detail · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'verified' | 'blocked') {
  if (state === 'pass' || state === 'verified') {
    return <Badge tone="success">{state === 'pass' ? 'Passed' : 'Verified'}</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

function transitionBadge(state: 'untested' | 'blocked') {
  return state === 'untested' ? (
    <Badge tone="warning">Untested</Badge>
  ) : (
    <Badge tone="danger">Blocked</Badge>
  );
}

export default async function ShiftDetailPage({
  params,
}: {
  params: Promise<{ shiftId: string }>;
}) {
  const { shiftId } = await params;
  const idShapeValid = isShiftIdShape(shiftId);
  const detailPermission = getPermissionDefinition('shifts.detail.read');
  const interventionPermission = getPermissionDefinition('shifts.intervene.write');
  const detailAvailable = isPermissionAvailable('shifts.detail.read');
  const interventionAvailable = isPermissionAvailable('shifts.intervene.write');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">Shift Detail</h1>
          <Badge tone="warning">Awaiting API · CP-96</Badge>
        </div>
        <Link
          href="/shifts"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
        >
          Back to shift readiness
        </Link>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-96 requires the full shift lifecycle with audit data, intervention actions only where the
        backend supports them, and tests for invalid state transitions. No ADMIN shift detail or
        intervention route exists, so this page fetches nothing and renders no lifecycle values or
        action controls.
      </p>

      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Requested shift ID
            </div>
            <code className="mt-1 block break-all text-sm font-semibold text-slate-900">
              {shiftId}
            </code>
          </div>
          <Badge tone={idShapeValid ? 'neutral' : 'danger'}>
            {idShapeValid ? 'UUID shape only' : 'Not a UUID'}
          </Badge>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Shape check only — no existence, lifecycle or audit lookup is possible without an ADMIN
          detail endpoint. Nothing below is shift record data.
        </p>
      </Card>

      {!idShapeValid && (
        <div className="mb-6">
          <ErrorBanner message="The shift ID in the URL is not UUID-shaped. No record, transition or audit request was attempted." />
        </div>
      )}

      <EmptyState
        title={idShapeValid ? 'Shift detail unavailable' : 'Invalid shift ID'}
        description={
          idShapeValid
            ? 'No ADMIN shift detail endpoint exists. Lifecycle, audit and intervention sections are documented as blocked rather than fabricated from the database schema or seed fixtures.'
            : 'The route parameter is not a UUID. Correct the URL to inspect the gated detail shell; no request is made in either case.'
        }
      />

      <section aria-labelledby="lifecycle-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="lifecycle-heading" className="text-sm font-bold text-slate-900">
            Shift lifecycle
          </h2>
          <Badge tone="warning">Enum-only states</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Written by</th>
                <th className="px-4 py-3 font-semibold">Trigger</th>
                <th className="px-4 py-3 font-semibold">Admin visible</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {SHIFT_LIFECYCLE_STAGES.map((stage) => (
                <tr key={stage.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="text-xs font-semibold text-slate-800">{stage.status}</code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{stage.writtenBy}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{stage.trigger}</td>
                  <td className="px-4 py-3">
                    <Badge tone="neutral">No</Badge>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{stage.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Key finding: <strong>IN_PROGRESS and COMPLETED have no writer.</strong> Check-in/check-out
          completes a <code>ShiftBooking</code>; the parent shift row remains FILLED. The page must
          not imply a completed shift lifecycle that the backend never produces.
        </p>
      </section>

      <section aria-labelledby="transitions-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="transitions-heading" className="text-sm font-bold text-slate-900">
            Invalid state transitions
          </h2>
          <Badge tone="warning">Guards untested</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Transition</th>
                <th className="px-4 py-3 font-semibold">Expected guard</th>
                <th className="px-4 py-3 font-semibold">Code evidence</th>
                <th className="px-4 py-3 font-semibold">Test</th>
                <th className="px-4 py-3 font-semibold">Test evidence</th>
              </tr>
            </thead>
            <tbody>
              {SHIFT_TRANSITION_CHECKS.map((check) => (
                <tr key={check.id} className="border-b border-slate-100 last:border-0">
                  <td className="max-w-xs px-4 py-3 font-semibold text-slate-900">
                    {check.transition}
                  </td>
                  <td className="px-4 py-3">
                    <code className="break-all text-xs text-slate-700">{check.expectedGuard}</code>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {check.codeEvidence}
                  </td>
                  <td className="px-4 py-3">{transitionBadge(check.state)}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {check.testEvidence}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Guards exist in <code>services/shift-service.ts</code>, but the test suite only covers
          publish/edit/cancel happy paths and insufficient-wallet rejection. Rejection paths must be
          tested before CP-96 can be called complete.
        </p>
      </section>

      <section aria-labelledby="interventions-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="interventions-heading" className="text-sm font-bold text-slate-900">
            Intervention actions
          </h2>
          <Badge tone="danger">{SHIFT_INTERVENTION_ACTIONS.length} blocked</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Required backend support</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {SHIFT_INTERVENTION_ACTIONS.map((action) => (
                <tr key={action.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{action.label}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {action.requiredBackendSupport}
                  </td>
                  <td className="px-4 py-3">{stateBadge(action.state)}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{action.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          No intervention button is rendered. Employer edit/cancel routes are owner-checked and
          cannot be reused by an ADMIN without inventing an override.
        </p>
      </section>

      <section aria-labelledby="audit-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="audit-heading" className="text-sm font-bold text-slate-900">
            Audit data
          </h2>
          <Badge tone="danger">No shift audit trail</Badge>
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
              {SHIFT_AUDIT_REQUIREMENTS.map((entry) => (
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
          <code>AdminAuditLog</code> exists in <code>packages/db/prisma/schema.prisma</code>. Shift
          transitions write no entries, and the existing booking audit attributes the action to the
          worker with <code>actorType SYSTEM_CRON</code> — review history needs correct attribution.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-96 test status
          </h2>
          <Badge tone="warning">
            {SHIFT_DETAIL_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {SHIFT_DETAIL_TEST_STATUS.map((test) => (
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
          Registry entries <code>{detailPermission.id}</code> and{' '}
          <code>{interventionPermission.id}</code> are currently{' '}
          <strong>{detailAvailable ? 'available' : 'unregistered'}</strong> and{' '}
          <strong>{interventionAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {detailPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {SHIFT_DETAIL_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
