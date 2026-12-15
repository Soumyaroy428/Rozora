import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  NOTIFICATION_API_FACTS,
  NOTIFICATION_CAPABILITIES,
  NOTIFICATION_PAYLOAD_FIELDS,
  NOTIFICATION_TEST_CHECKS,
  NOTIFICATION_TEST_STATUS,
  NOTIFICATION_UNBLOCK_STEPS,
  PIPELINE_FACTS,
} from '../../lib/notifications';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Admin notifications · Rozora Admin Console',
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

export default function AdminNotificationsPage() {
  const notificationsPermission = getPermissionDefinition('notifications.read');
  const notificationsAvailable = isPermissionAvailable('notifications.read');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Admin Notifications</h1>
        <Badge tone="warning">Awaiting API · CP-105</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-105 requires operational alerts and unread/read state displayed if supported, with
        deep-link and permission-aware content tests. A Redis pipeline exists but is never wired
        into the app — no alerts, inbox, read transitions or deep links — so this page renders no
        bell, badge, list or links.
      </p>

      <EmptyState
        title="Notifications unavailable"
        description="NotificationService is constructed by one test and nothing else: no flow enqueues, no route lists, nothing marks read, and no consumer drains the delivery queue. There is no feed to show an admin."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">Pipeline unwired</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-105</th>
              </tr>
            </thead>
            <tbody>
              {NOTIFICATION_API_FACTS.map((fact) => (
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
          Source of truth: <code>server/api/src/services/notification-service.ts</code> and{' '}
          <code>server/api/src/app.ts</code> (zero NotificationService references).{' '}
          <code>docs/FRONTEND_API_MAPPING.md</code> correctly marks the feed{' '}
          <code>MISSING_BACKEND_API</code>.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-105 capabilities
          </h2>
          <Badge tone="danger">{NOTIFICATION_CAPABILITIES.length} blocked</Badge>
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
              {NOTIFICATION_CAPABILITIES.map((capability) => (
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
          No bell, badge or inbox is rendered — <code>read</code> is never set true anywhere, so an
          unread count would be a permanent fiction.
        </p>
      </section>

      <section aria-labelledby="payload-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="payload-heading" className="text-sm font-bold text-slate-900">
            Notification payload model
          </h2>
          <Badge tone="warning">No deep-link fields</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[50rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Field</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Exposure once routed</th>
              </tr>
            </thead>
            <tbody>
              {NOTIFICATION_PAYLOAD_FIELDS.map((field) => (
                <tr key={field.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="break-all text-xs font-semibold text-slate-800">
                      {field.field}
                    </code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{field.type}</td>
                  <td className="max-w-md px-4 py-3 text-xs text-slate-600">{field.exposure}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Schema: <code>UserNotification</code> in <code>notification-service.ts</code>. There is no
          entity type/id, URL or action field — deep links would have to be guessed from free text,
          which the frontend must never do.
        </p>
      </section>

      <section aria-labelledby="pipeline-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="pipeline-heading" className="text-sm font-bold text-slate-900">
            Pipeline reality
          </h2>
          <Badge tone="danger">Built, never switched on</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Aspect</th>
                <th className="px-4 py-3 font-semibold">Current state</th>
                <th className="px-4 py-3 font-semibold">Required</th>
              </tr>
            </thead>
            <tbody>
              {PIPELINE_FACTS.map((fact) => (
                <tr key={fact.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{fact.aspect}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{fact.currentState}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">{fact.required}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Storage is a per-user Redis list trimmed to the newest 50, with delivery-queue entries (
          <code>attempts/maxAttempts 3</code>) that <strong>no consumer drains</strong> — the
          pipeline stops at enqueue.
        </p>
      </section>

      <section aria-labelledby="tests-matrix-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-matrix-heading" className="text-sm font-bold text-slate-900">
            Deep-link and permission tests
          </h2>
          <Badge tone="warning">
            {NOTIFICATION_TEST_CHECKS.filter((test) => test.state === 'covered').length} covered ·{' '}
            {NOTIFICATION_TEST_CHECKS.filter((test) => test.state === 'untested').length} untested ·{' '}
            {NOTIFICATION_TEST_CHECKS.filter((test) => test.state === 'blocked').length} blocked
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
              {NOTIFICATION_TEST_CHECKS.map((test) => (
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
          One CP-33 service test covers enqueue→list (CI, Redis). Trim, ordering, read transitions,
          producer coverage, permissions and deep links are all untested or impossible today.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-105 test status
          </h2>
          <Badge tone="warning">
            {NOTIFICATION_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {NOTIFICATION_TEST_STATUS.map((test) => (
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
          Registry entry <code>{notificationsPermission.id}</code> is currently{' '}
          <strong>{notificationsAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {notificationsPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {NOTIFICATION_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
