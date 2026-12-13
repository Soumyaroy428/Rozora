'use client';

import type { ReactNode } from 'react';
import { Badge, Card } from './ui/primitives';
import { useAdminAuth } from './admin-auth-provider';
import {
  roleHasPermission,
  type AdminPermissionId,
  type AdminPermissionDefinition,
} from '../lib/permissions';

/**
 * Client-side permission check, mirroring the backend's `requireRole('ADMIN')`.
 * The server remains authoritative; this only decides what to render.
 */
export function useAdminPermission(permission: AdminPermissionId): boolean {
  const { status, user } = useAdminAuth();
  if (status !== 'authenticated') return false;
  return roleHasPermission(user?.role, permission);
}

export function RequirePermission({
  permission,
  children,
  fallback,
}: {
  permission: AdminPermissionId;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const allowed = useAdminPermission(permission);

  if (allowed) return <>{children}</>;

  return (
    <>
      {fallback ?? (
        <Card>
          <h2 className="text-sm font-bold text-slate-900">Permission required</h2>
          <p className="mt-2 text-sm text-slate-600">
            This action requires the server-confirmed <code>ADMIN</code> role. Sign in with a
            provisioned admin account to continue.
          </p>
        </Card>
      )}
    </>
  );
}

export function PermissionStateBadge({ definition }: { definition: AdminPermissionDefinition }) {
  if (definition.endpointState === 'enforced') {
    return <Badge tone="success">Admin enforced</Badge>;
  }
  if (definition.endpointState === 'unregistered') {
    return <Badge tone="warning">Route not registered</Badge>;
  }
  return <Badge tone="neutral">Client-only</Badge>;
}
