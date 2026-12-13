'use client';

import { Badge, Card } from '../../components/ui/primitives';
import { useAdminAuth } from '../../components/admin-auth-provider';
import {
  ADMIN_PERMISSION_DEFINITIONS,
  roleHasPermission,
  type AdminRoleName,
} from '../../lib/permissions';

const ROLES: AdminRoleName[] = ['ADMIN', 'EMPLOYER', 'WORKER'];

export function AccessMatrix() {
  const { status, user } = useAdminAuth();
  const currentRole = user?.role;

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-900">
          Role matrix (verified from the same registry)
        </h2>
        <Badge tone={status === 'authenticated' ? 'success' : 'neutral'}>
          {status === 'authenticated'
            ? `Signed in as ${currentRole ?? 'unknown role'}`
            : 'No admin session'}
        </Badge>
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <th className="px-4 py-3 font-semibold">Permission</th>
              {ROLES.map((role) => (
                <th key={role} className="px-4 py-3 font-semibold">
                  {role}
                  {status === 'authenticated' && currentRole === role && (
                    <span className="ml-1 text-teal-700">(current)</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ADMIN_PERMISSION_DEFINITIONS.map((definition) => (
              <tr key={definition.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3">
                  <div className="font-semibold text-slate-900">{definition.label}</div>
                  <div className="text-[11px] text-slate-500">{definition.screen}</div>
                </td>
                {ROLES.map((role) => {
                  const granted = roleHasPermission(role, definition.id);
                  return (
                    <td key={role} className="px-4 py-3">
                      {granted ? (
                        <Badge tone="success">Granted</Badge>
                      ) : (
                        <Badge tone="neutral">Denied</Badge>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <p className="mt-2 text-xs text-slate-500">
        Client-side grants mirror <code>requireRole(&apos;ADMIN&apos;)</code>; the API still returns{' '}
        <code>403 FORBIDDEN</code> to any request without a server-confirmed ADMIN session (
        <code>rbac.test.ts</code> covers this).
      </p>
    </section>
  );
}
