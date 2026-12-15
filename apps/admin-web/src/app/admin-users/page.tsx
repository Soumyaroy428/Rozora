import type { Metadata } from 'next';
import { Badge, Card, EmptyState } from '../../components/ui/primitives';
import {
  ADMIN_USER_API_FACTS,
  ADMIN_USER_CAPABILITIES,
  ADMIN_USER_TEST_STATUS,
  ADMIN_USER_UNBLOCK_STEPS,
  ESCALATION_GUARDS,
  ROLE_MODEL,
  ROLE_TEST_CHECKS,
} from '../../lib/admin-users';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

export const metadata: Metadata = {
  title: 'Admin users and roles · Rozora Admin Console',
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

export default function AdminUserRolePage() {
  const usersPermission = getPermissionDefinition('adminUsers.read');
  const rolesPermission = getPermissionDefinition('roles.write');
  const usersAvailable = isPermissionAvailable('adminUsers.read');
  const rolesAvailable = isPermissionAvailable('roles.write');

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Admin User and Role Management</h1>
        <Badge tone="warning">Awaiting API · CP-107</Badge>
      </header>

      <p className="mb-6 max-w-3xl text-sm text-slate-600">
        CP-107 allows implementation only if the backend supports it, with privilege-escalation and
        self-lockout prevention plus role-matrix and audit tests. Roles are immutable via API —
        assigned at signup (never ADMIN) or seed — so this page renders no user list, role controls
        or matrix editor, and documents the guards any future endpoint must ship first.
      </p>

      <EmptyState
        title="Role management unavailable"
        description="There is no admin user-list, role-change or suspend endpoint. requireRole enforcement and its tests exist, but no write path does — so there is nothing safe to put in front of an operator yet."
      />

      <section aria-labelledby="api-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="api-heading" className="text-sm font-bold text-slate-900">
            Verified API surface
          </h2>
          <Badge tone="warning">Roles immutable via API</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Route</th>
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Verified in</th>
                <th className="px-4 py-3 font-semibold">Relevance to CP-107</th>
              </tr>
            </thead>
            <tbody>
              {ADMIN_USER_API_FACTS.map((fact) => (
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
          Source of truth: <code>server/api/src/middleware/auth.ts</code>,{' '}
          <code>services/otp-service.ts</code>, <code>packages/db/prisma/seed.ts</code>. No{' '}
          <code>user.update</code> in server source touches <code>role</code> — updates cover
          reliability and KYC fields only.
        </p>
      </section>

      <section aria-labelledby="capabilities-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="capabilities-heading" className="text-sm font-bold text-slate-900">
            CP-107 capabilities
          </h2>
          <Badge tone="danger">{ADMIN_USER_CAPABILITIES.length} blocked</Badge>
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
              {ADMIN_USER_CAPABILITIES.map((capability) => (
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
          No grant/promote/demote/suspend control is rendered — with no write path, the safest UI is
          the one that cannot be abused. The role <em>matrix display</em> already lives on{' '}
          <code>/permissions</code> (client-side classification, CP-84).
        </p>
      </section>

      <section aria-labelledby="role-model-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="role-model-heading" className="text-sm font-bold text-slate-900">
            Role model and assignment points
          </h2>
          <Badge tone="neutral">UserRole enum</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[54rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Assigned where</th>
                <th className="px-4 py-3 font-semibold">Changeable via API</th>
                <th className="px-4 py-3 font-semibold">Token effect</th>
              </tr>
            </thead>
            <tbody>
              {ROLE_MODEL.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <code className="text-xs font-semibold text-slate-800">{entry.role}</code>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{entry.assignedWhere}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">
                    {entry.changedViaApi}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{entry.tokenEffect}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Role is copied into JWT claims at sign-in (<code>signAccessToken</code>) and verified from
          the payload per request — a future DB role change needs explicit token-propagation
          semantics (revoke or refresh-boundary), or demoted admins keep working tokens.
        </p>
      </section>

      <section aria-labelledby="guards-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="guards-heading" className="text-sm font-bold text-slate-900">
            Escalation and self-lockout guardrails
          </h2>
          <Badge tone="danger">{ESCALATION_GUARDS.length} required</Badge>
        </div>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Guard</th>
                <th className="px-4 py-3 font-semibold">Requirement</th>
                <th className="px-4 py-3 font-semibold">Current state</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {ESCALATION_GUARDS.map((guard) => (
                <tr key={guard.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{guard.guard}</td>
                  <td className="max-w-xs px-4 py-3 text-xs text-slate-600">{guard.requirement}</td>
                  <td className="max-w-sm px-4 py-3 text-xs text-slate-600">
                    {guard.currentState}
                  </td>
                  <td className="px-4 py-3">{stateBadge(guard.state)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <p className="mt-2 text-xs text-slate-500">
          Load-bearing detail: seed provisions exactly <strong>one</strong> fixture ADMIN, and{' '}
          <code>suspendedUntil</code> enforcement has no writer — last-admin protection must exist
          in the first transaction of any future role endpoint, not as a follow-up.
        </p>
      </section>

      <section aria-labelledby="tests-matrix-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-matrix-heading" className="text-sm font-bold text-slate-900">
            Role-matrix and audit tests
          </h2>
          <Badge tone="warning">
            {ROLE_TEST_CHECKS.filter((test) => test.state === 'covered').length} covered ·{' '}
            {ROLE_TEST_CHECKS.filter((test) => test.state === 'untested').length} untested ·{' '}
            {ROLE_TEST_CHECKS.filter((test) => test.state === 'blocked').length} blocked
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
              {ROLE_TEST_CHECKS.map((test) => (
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
          Guard-level matrix behaviour is genuinely covered (<code>middleware/rbac.test.ts</code>,
          CI). Management-level behaviour — signup exclusion, self-change, last-admin, token
          staleness, role audit — has no surface to test.
        </p>
      </section>

      <section aria-labelledby="tests-heading" className="mt-10">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 id="tests-heading" className="text-sm font-bold text-slate-900">
            CP-107 test status
          </h2>
          <Badge tone="warning">
            {ADMIN_USER_TEST_STATUS.filter((test) => test.state === 'blocked').length} blocked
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
              {ADMIN_USER_TEST_STATUS.map((test) => (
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
          Registry entries <code>{usersPermission.id}</code> and <code>{rolesPermission.id}</code>{' '}
          are currently <strong>{usersAvailable ? 'available' : 'unregistered'}</strong> and{' '}
          <strong>{rolesAvailable ? 'available' : 'unregistered'}</strong>.{' '}
          {usersPermission.verifiedIn}.
        </p>
      </section>

      <section aria-labelledby="unblock-heading" className="mt-10">
        <h2 id="unblock-heading" className="mb-3 text-sm font-bold text-slate-900">
          Unblock checklist
        </h2>
        <Card>
          <ol className="grid list-decimal gap-2 pl-5 text-sm text-slate-700">
            {ADMIN_USER_UNBLOCK_STEPS.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>
      </section>
    </main>
  );
}
