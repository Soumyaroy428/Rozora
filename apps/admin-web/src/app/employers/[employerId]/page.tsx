import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState, ErrorBanner } from '../../../components/ui/primitives';
import {
  EMPLOYER_VERIFICATION_ACTIONS,
  EMPLOYER_VERIFICATION_CONTROLS,
  EMPLOYER_VERIFICATION_TEST_STATUS,
  EMPLOYER_VERIFICATION_UNBLOCK_STEPS,
} from '../../../lib/employer-actions';
import {
  EMPLOYER_DETAIL_CONTROLS,
  EMPLOYER_DETAIL_FIELDS,
  EMPLOYER_DETAIL_SECTIONS,
  EMPLOYER_DETAIL_TEST_STATUS,
  EMPLOYER_DETAIL_UNBLOCK_STEPS,
  isEmployerIdShape,
} from '../../../lib/employer-detail';
import { getPermissionDefinition, isPermissionAvailable } from '../../../lib/permissions';

export const metadata: Metadata = {
  title: 'Employer detail · Rozora Admin Console',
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

export default async function EmployerDetailPage({
  params,
}: {
  params: Promise<{ employerId: string }>;
}) {
  const { employerId } = await params;
  const idShapeValid = isEmployerIdShape(employerId);
  const actionPermission = getPermissionDefinition('employers.verify.write');
  const actionAvailable = isPermissionAvailable('employers.verify.write');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">Employer Detail</h1>
          <Badge tone="warning">Awaiting API · CP-90/91</Badge>
        </div>
        <Link
          href="/employers"
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
        >
          Back to employer readiness
        </Link>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-90 requires allowed business details, documents and status history. No ADMIN employer
        detail, document, status-history or audit-read endpoint is registered, so this page fetches
        nothing and displays no employer field values. It documents the exact blockers and the
        controls that must exist before sensitive data can be shown. CP-91 verification actions are
        blocked for the same reason and documented at the end of this page.
      </p>

      <Card className="mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Requested employer ID
            </div>
            <code className="mt-1 block break-all text-sm font-semibold text-slate-900">
              {employerId}
            </code>
          </div>
          <Badge tone={idShapeValid ? 'neutral' : 'danger'}>
            {idShapeValid ? 'UUID shape only' : 'Not a UUID'}
          </Badge>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Shape check only — no existence, ownership or status lookup is possible without an ADMIN
          detail endpoint. Nothing below is record data.
        </p>
      </Card>

      {!idShapeValid && (
        <div className="mb-6">
          <ErrorBanner message="The employer ID in the URL is not UUID-shaped. No record lookup was attempted." />
        </div>
      )}

      <EmptyState
        title={idShapeValid ? 'Employer record unavailable' : 'Invalid employer ID'}
        description={
          idShapeValid
            ? 'No ADMIN employer detail endpoint exists. Business details, documents and status history are rendered as blocked sections rather than fabricated from database schema or seed fixtures.'
            : 'The route parameter is not a UUID. Correct the URL to inspect the gated detail shell; no API request is made in either case.'
        }
      />

      <section aria-labelledby="sections-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="sections-heading" className="text-sm font-bold text-slate-900">
            CP-90 detail sections
          </h2>
          <Badge tone="danger">
            {EMPLOYER_DETAIL_SECTIONS.filter((section) => section.state === 'blocked').length}{' '}
            blocked
          </Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {EMPLOYER_DETAIL_SECTIONS.map((section) => (
            <Card key={section.id}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">{section.label}</h3>
                {stateBadge(section.state)}
              </div>
              <p className="mt-3 text-xs text-slate-700">
                <span className="font-semibold text-slate-900">Required:</span>{' '}
                {section.requirement}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-700">Verified evidence:</span>{' '}
                {section.evidence}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="fields-heading" className="mt-10">
        <h2 id="fields-heading" className="mb-3 text-sm font-bold text-slate-900">
          Field exposure policy
        </h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Field(s)</th>
                <th className="px-4 py-3 font-semibold">Source</th>
                <th className="px-4 py-3 font-semibold">Classification</th>
                <th className="px-4 py-3 font-semibold">Policy</th>
              </tr>
            </thead>
            <tbody>
              {EMPLOYER_DETAIL_FIELDS.map((field) => (
                <tr key={field.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {field.field}
                    </code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{field.source}</td>
                  <td className="px-4 py-3">
                    <Badge tone={field.classification === 'restricted' ? 'danger' : 'neutral'}>
                      {field.classification === 'restricted' ? 'Restricted' : 'Business summary'}
                    </Badge>
                  </td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{field.policy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Schema: <code>packages/db/prisma/schema.prisma</code>. Field names document what exists in
          the database; this page reads no rows and returns no values.
        </p>
      </section>

      <section aria-labelledby="documents-heading" className="mt-10">
        <h2 id="documents-heading" className="mb-3 text-sm font-bold text-slate-900">
          Documents and status history evidence
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <h3 className="text-sm font-bold text-slate-900">No employer document surface</h3>
            <ul className="mt-3 grid gap-2 text-xs text-slate-600">
              <li className="rounded-lg bg-slate-50 px-3 py-2">
                There is no employer-document model, upload route, metadata route or listing route.
              </li>
              <li className="rounded-lg bg-slate-50 px-3 py-2">
                The only storage read route accepts attendance selfies;{' '}
                <code>createSignedReadUrl</code> rejects any object key outside{' '}
                <code>attendance-selfies/</code>.
              </li>
              <li className="rounded-lg bg-slate-50 px-3 py-2">
                <code>GstInvoice.pdfObjectKey</code> is a private billing-file key with no read
                route; keys must never be exposed as public URLs.
              </li>
            </ul>
          </Card>
          <Card>
            <h3 className="text-sm font-bold text-slate-900">No status history or audit read</h3>
            <ul className="mt-3 grid gap-2 text-xs text-slate-600">
              <li className="rounded-lg bg-slate-50 px-3 py-2">
                <code>User.kycStatus</code> is only the current value; no transition history table
                exists.
              </li>
              <li className="rounded-lg bg-slate-50 px-3 py-2">
                <code>AdminAuditLog</code> exists, but writes are limited to AttendanceService
                booking/dispute actions. KYC changes do not write an audit entry.
              </li>
              <li className="rounded-lg bg-slate-50 px-3 py-2">
                GAP-02 in <code>docs/FRONTEND_GAPS_AND_DECISIONS.md</code> lists{' '}
                <code>GET /admin/audit-logs</code> as missing and BLOCKED.
              </li>
            </ul>
          </Card>
        </div>
      </section>

      <section aria-labelledby="controls-heading" className="mt-10">
        <h2 id="controls-heading" className="mb-3 text-sm font-bold text-slate-900">
          Sensitive-data access and audit controls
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
              {EMPLOYER_DETAIL_CONTROLS.map((control) => (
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
          Source: <code>rozora-docs/PRIVACY_AND_DATA_GOVERNANCE.md</code> — identity verification
          metadata, government-ID references, PAN status, UPI details and selfie/attendance evidence
          require restricted access and access logging.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-90 test status
          </h2>
          <Badge tone="warning">
            {EMPLOYER_DETAIL_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {EMPLOYER_DETAIL_TEST_STATUS.map((test) => (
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
            {EMPLOYER_DETAIL_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>

      <section aria-labelledby="actions-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="actions-heading" className="text-sm font-bold text-slate-900">
            Verification actions (CP-91)
          </h2>
          <Badge tone="warning">Awaiting API · CP-91</Badge>
          <Badge tone="danger">
            {EMPLOYER_VERIFICATION_ACTIONS.filter((action) => action.state === 'blocked').length}{' '}
            blocked
          </Badge>
        </div>
        <Card className="mb-4">
          <p className="text-sm text-slate-600">
            No approve, reject or request-more-info control is rendered, and this page sends no
            verification-decision request. The backend supports none of the exact transitions, so a
            clickable control would only fake an outcome.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Registry entry <code>{actionPermission.id}</code> is currently{' '}
            <strong>{actionAvailable ? 'available' : 'unregistered'}</strong>.{' '}
            {actionPermission.verifiedIn}.
          </p>
        </Card>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Required transition</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {EMPLOYER_VERIFICATION_ACTIONS.map((action) => (
                <tr key={action.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{action.label}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {action.requiredTransition}
                  </td>
                  <td className="px-4 py-3">{stateBadge(action.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{action.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <h3 className="mb-3 mt-8 text-sm font-bold text-slate-900">
          Reason, audit and unauthorized-action evidence
        </h3>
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
              {EMPLOYER_VERIFICATION_CONTROLS.map((control) => (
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
          Documentation mismatch: <code>docs/FRONTEND_API_MAPPING.md</code> marks the pending/review
          KYC routes as <code>VERIFIED</code>, but <code>server/api/src/app.ts</code> registers
          neither. Code is authoritative for this gate.
        </p>

        <h3 className="mb-3 mt-8 text-sm font-bold text-slate-900">CP-91 test status</h3>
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
              {EMPLOYER_VERIFICATION_TEST_STATUS.map((test) => (
                <tr key={test.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{test.label}</td>
                  <td className="px-4 py-3">{stateBadge(test.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{test.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <h3 className="mb-3 mt-8 text-sm font-bold text-slate-900">Action unblock checklist</h3>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {EMPLOYER_VERIFICATION_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
