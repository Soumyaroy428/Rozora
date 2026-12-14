import type { Metadata } from 'next';
import { PermissionStateBadge } from '../../components/admin-permission';
import { Badge, Card } from '../../components/ui/primitives';
import { ADMIN_PERMISSION_DEFINITIONS } from '../../lib/permissions';
import { AccessMatrix } from './access-matrix';

export const metadata: Metadata = {
  title: 'Access matrix · Rozora Admin Console',
};

export default function AdminPermissionsPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">Access Matrix</h1>
        <Badge tone="warning">Permissions · CP-84</Badge>
      </header>

      <p className="mb-8 max-w-3xl text-sm text-slate-600">
        Every console screen and action is mapped to one permission in{' '}
        <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">src/lib/permissions.ts</code>.
        The backend role model is exactly <code>WORKER | EMPLOYER | ADMIN</code>; there are no admin
        sub-roles. All registered <code>/api/v1/admin/*</code> routes are guarded by{' '}
        <code>requireRole(&apos;ADMIN&apos;)</code>, so only a server-confirmed ADMIN session holds
        these permissions. Actions whose backend route is not registered stay hidden — nothing is
        faked locally.
      </p>

      <AccessMatrix />

      <section className="mt-10">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Permission registry</h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[52rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-semibold">Screen</th>
                <th className="px-4 py-3 font-semibold">Action</th>
                <th className="px-4 py-3 font-semibold">Endpoint</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Backend status</th>
              </tr>
            </thead>
            <tbody>
              {ADMIN_PERMISSION_DEFINITIONS.map((definition) => (
                <tr key={definition.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-semibold text-slate-900">{definition.screen}</td>
                  <td className="px-4 py-3 text-slate-600">{definition.action}</td>
                  <td className="px-4 py-3">
                    {definition.method && definition.path ? (
                      <code className="break-all text-xs text-slate-700">
                        {definition.method} {definition.path}
                      </code>
                    ) : definition.endpointState === 'unregistered' ? (
                      <span className="text-xs font-semibold text-amber-700">
                        Route not registered
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">No API call</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <code className="text-xs font-semibold text-teal-800">
                      {definition.requiredRole}
                    </code>
                  </td>
                  <td className="px-4 py-3">
                    <PermissionStateBadge definition={definition} />
                    <div className="mt-1 text-[11px] text-slate-500">{definition.verifiedIn}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-600">
        <p className="font-semibold text-slate-900">403 vs 401 policy</p>
        <p className="mt-1">
          <code>401 UNAUTHORIZED</code> is treated as an expired session: refresh once, then
          redirect to sign-in. <code>403 FORBIDDEN</code> is a role/permission denial and never
          triggers a re-login; the action reports the server denial and changes nothing.
        </p>
      </section>
    </main>
  );
}
