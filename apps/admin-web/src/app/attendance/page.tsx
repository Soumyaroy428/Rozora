import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  ATTENDANCE_API_FACTS,
  ATTENDANCE_CAPABILITIES,
  ATTENDANCE_FIELDS,
  ATTENDANCE_TEST_STATUS,
  ATTENDANCE_UNBLOCK_STEPS,
  BOOKING_STATUS_MODEL,
  DISPUTE_STATUS_MODEL,
  FRESHNESS_REQUIREMENTS,
  VERIFICATION_CHECKS,
} from '../../lib/attendance';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Attendance monitoring · Rozora Admin Console',
};

function stateBadge(state: 'pass' | 'verified' | 'blocked') {
  if (state === 'pass' || state === 'verified') {
    return <Badge tone="success">{state === 'pass' ? 'Passed' : 'Verified'}</Badge>;
  }
  return <Badge tone="danger">Blocked</Badge>;
}

export default function AttendanceMonitoringPage() {
  const attendancePermission = getPermissionDefinition('attendance.read');
  const attendanceReadAvailable = isPermissionAvailable('attendance.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Attendance Monitoring</h1>
        <Badge tone="warning">Awaiting API · CP-97</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-97 requires check-in/out and verification states displayed from the backend, without
        treating raw location as proof, with freshness and dispute-state tests. Check-in, check-out
        and dispute handling exist only as service methods — no HTTP routes and no ADMIN read
        endpoint — so this page renders no attendance rows, coordinates or live claims.
      </p>

      <EmptyState
        title="Attendance dataset unavailable"
        description="The attendance HTTP surface is only selfie upload/read URLs. AttendanceService check-in/out and dispute methods are never called by a route, and no ADMIN endpoint returns booking attendance. There is no monitoring feed to display or poll."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">Service-only lifecycle</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-97</th>
              </tr>
            </thead>
            <tbody>
              {ATTENDANCE_API_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {fact.route}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <code className="text-xs text-teal-800">{fact.guard}</code>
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
          Source of truth: <code>server/api/src/routes/attendance.ts</code> — the injected{' '}
          <code>_attendanceService</code> parameter is unused, so no route reaches check-in,
          check-out or dispute logic.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-97 capabilities
          </h2>
          <Badge tone="danger">{ATTENDANCE_CAPABILITIES.length} blocked</Badge>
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
              {ATTENDANCE_CAPABILITIES.map((capability) => (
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
          No attendance table, freshness badge or location display is rendered: there is no feed
          behind them, and raw location must never be presented as proof.
        </p>
      </section>

      <section aria-labelledby="verification-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="verification-heading" className="text-sm font-bold text-slate-900">
            Verification checks
          </h2>
          <Badge tone="warning">Approved logic is server-side only</Badge>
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
              {VERIFICATION_CHECKS.map((check) => (
                <tr key={check.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{check.control}</td>
                  <td className="px-4 py-3">{stateBadge(check.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{check.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          The geofence verdict is the only approved location logic: PostGIS <code>ST_DWithin</code>{' '}
          against the store radius, computed server-side. The stored evidence is the resulting
          distance — never a raw coordinate.
        </p>
      </section>

      <section aria-labelledby="statuses-heading" className="mt-10">
        <h2 id="statuses-heading" className="mb-3 text-sm font-bold text-slate-900">
          Booking and dispute status model
        </h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-semibold">Booking status</th>
                  <th className="px-4 py-3 font-semibold">Meaning / writer</th>
                </tr>
              </thead>
              <tbody>
                {BOOKING_STATUS_MODEL.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <code className="text-xs font-semibold text-slate-800">{entry.status}</code>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {entry.meaning} <span className="text-slate-400">({entry.writtenBy})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[30rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3 font-semibold">Dispute status</th>
                  <th className="px-4 py-3 font-semibold">Meaning / writer</th>
                </tr>
              </thead>
              <tbody>
                {DISPUTE_STATUS_MODEL.map((entry) => (
                  <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                    <td className="px-4 py-3">
                      <code className="text-xs font-semibold text-slate-800">{entry.status}</code>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {entry.meaning} <span className="text-slate-400">({entry.writtenBy})</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Enum values with no writer (<code>NO_SHOW</code>, <code>UNDER_REVIEW</code>) must not be
          shown as reachable states in a monitoring UI until a transition exists.
        </p>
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
              {ATTENDANCE_FIELDS.map((field) => (
                <tr key={field.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {field.fields}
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
                          : field.classification === 'verdict'
                            ? 'Verdict'
                            : 'Operational'}
                    </Badge>
                  </td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{field.policy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Schema: <code>packages/db/prisma/schema.prisma</code>. Raw latitude/longitude from
          check-in input are used for the geofence computation and then discarded; the geography
          columns have no writer.
        </p>
      </section>

      <section aria-labelledby="freshness-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="freshness-heading" className="text-sm font-bold text-slate-900">
            Data freshness requirements
          </h2>
          <Badge tone="danger">No feed to poll</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Requirement</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {FRESHNESS_REQUIREMENTS.map((requirement) => (
                <tr key={requirement.id} className="border-b border-slate-100 last:border-0">
                  <td className="max-w-xs px-4 py-3 font-semibold text-slate-900">
                    {requirement.requirement}
                  </td>
                  <td className="px-4 py-3">{stateBadge(requirement.state)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{requirement.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-97 test status
          </h2>
          <Badge tone="warning">
            {ATTENDANCE_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {ATTENDANCE_TEST_STATUS.map((test) => (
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
          Registry entry <code>{attendancePermission.id}</code> is currently{' '}
          <strong>{attendanceReadAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {attendancePermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {ATTENDANCE_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
