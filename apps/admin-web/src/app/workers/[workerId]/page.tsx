import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card, EmptyState, ErrorBanner } from '../../../components/ui/primitives';
import {
  SIGNED_URL_CHECKS,
  WORKER_DETAIL_FIELDS,
  WORKER_DETAIL_TEST_STATUS,
  WORKER_DETAIL_UNBLOCK_STEPS,
  WORKER_DOCUMENT_FACTS,
  WORKER_REVIEW_SECTIONS,
  isWorkerIdShape,
} from '../../../lib/worker-detail';
import { getPermissionDefinition, isPermissionAvailable } from '../../../lib/permissions';

export const metadata: Metadata = {
  title: 'Worker detail · Rozora Admin Console',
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

export default async function WorkerDetailPage({
  params,
}: {
  params: Promise<{ workerId: string }>;
}) {
  const { workerId } = await params;
  const idShapeValid = isWorkerIdShape(workerId);
  const profilePermission = getPermissionDefinition('workers.profile.read');
  const profileAvailable = isPermissionAvailable('workers.profile.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">Worker Detail</h1>
          <Badge tone="warning">Awaiting API · CP-93</Badge>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/workers/${encodeURIComponent(workerId)}/review`}
            className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2"
          >
            Verification decisions
          </Link>
          <Link
            href="/workers"
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            Back to worker readiness
          </Link>
        </div>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-93 requires document status and review evidence, with documents hidden from unauthorized
        roles and expiry-tested signed URLs where used. No ADMIN worker detail, KYC document or
        review-evidence route exists, so this page fetches nothing and displays no worker field
        values. It documents the blockers and the controls required before evidence can be shown.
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
          Shape check only — no existence, KYC or document lookup is possible without an ADMIN
          detail endpoint. Nothing below is record data.
        </p>
      </Card>

      {!idShapeValid && (
        <div className="mb-6">
          <ErrorBanner message="The worker ID in the URL is not UUID-shaped. No record lookup was attempted." />
        </div>
      )}

      <EmptyState
        title={idShapeValid ? 'Worker profile unavailable' : 'Invalid worker ID'}
        description={
          idShapeValid
            ? 'No ADMIN worker detail endpoint exists. Profile, document status and review evidence are rendered as blocked sections rather than fabricated from database schema or seed fixtures.'
            : 'The route parameter is not a UUID. Correct the URL to inspect the gated detail shell; no API request is made in either case.'
        }
      />

      <section aria-labelledby="sections-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="sections-heading" className="text-sm font-bold text-slate-900">
            CP-93 review sections
          </h2>
          <Badge tone="danger">
            {WORKER_REVIEW_SECTIONS.filter((section) => section.state === 'blocked').length} blocked
          </Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {WORKER_REVIEW_SECTIONS.map((section) => (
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
              {WORKER_DETAIL_FIELDS.map((field) => (
                <tr key={field.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {field.field}
                    </code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{field.source}</td>
                  <td className="px-4 py-3">
                    <Badge
                      tone={
                        field.classification === 'restricted' || field.classification === 'evidence'
                          ? 'danger'
                          : 'neutral'
                      }
                    >
                      {field.classification === 'restricted'
                        ? 'Restricted'
                        : field.classification === 'evidence'
                          ? 'Evidence'
                          : field.classification === 'operational'
                            ? 'Operational'
                            : 'Identity'}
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
          Document status and review evidence
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <h3 className="text-sm font-bold text-slate-900">No KYC document surface</h3>
            <ul className="mt-3 grid gap-2 text-xs text-slate-600">
              {WORKER_DOCUMENT_FACTS.map((fact) => (
                <li key={fact.id} className="rounded-lg bg-slate-50 px-3 py-2">
                  <span className="font-semibold text-slate-800">{fact.statement}</span>{' '}
                  {fact.evidence}
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <h3 className="text-sm font-bold text-slate-900">Signed URL and access evidence</h3>
            <ul className="mt-3 grid gap-2 text-xs text-slate-600">
              <li className="rounded-lg bg-slate-50 px-3 py-2">
                <code>StorageService</code> signs HMAC-SHA256 URLs with a default 300s read TTL and
                120s upload TTL; <code>verifySignedToken</code> rejects expired or tampered tokens.
              </li>
              <li className="rounded-lg bg-slate-50 px-3 py-2">
                Only <code>attendance-selfies/</code> keys are accepted. There is no KYC document
                namespace, so no KYC document URL can be issued today.
              </li>
              <li className="rounded-lg bg-slate-50 px-3 py-2">
                <strong className="text-amber-800">Access gap:</strong>{' '}
                <code>GET /api/v1/attendance/selfie-read-url</code> lets ADMIN sign any known
                attendance key without booking ownership or an audit entry.
              </li>
            </ul>
          </Card>
        </div>
      </section>

      <section aria-labelledby="urls-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="urls-heading" className="text-sm font-bold text-slate-900">
            Signed URL and access checks
          </h2>
          <Badge tone="warning">KYC documents blocked</Badge>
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
              {SIGNED_URL_CHECKS.map((check) => (
                <tr key={check.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{check.control}</td>
                  <td className="px-4 py-3">{stateBadge(check.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{check.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-93 test status
          </h2>
          <Badge tone="warning">
            {WORKER_DETAIL_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {WORKER_DETAIL_TEST_STATUS.map((test) => (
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
          Registry entry <code>{profilePermission.id}</code> is currently{' '}
          <strong>{profileAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {profilePermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {WORKER_DETAIL_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
