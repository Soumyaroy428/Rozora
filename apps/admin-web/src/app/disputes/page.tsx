'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAdminPermission } from '../../components/admin-permission';
import { Button, TextField } from '../../components/ui/form-controls';
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  SuccessBanner,
} from '../../components/ui/primitives';
import { adminRequest } from '../../lib/admin-api';
import { describeAdminError } from '../../lib/admin-errors';
import { getPermissionDefinition, isPermissionAvailable } from '../../lib/permissions';

const RESOLVE_PERMISSION = 'disputes.resolve.write' as const;

export default function AdminDisputesPage() {
  const available = isPermissionAvailable(RESOLVE_PERMISSION);
  const canResolve = useAdminPermission(RESOLVE_PERMISSION);
  const definition = getPermissionDefinition(RESOLVE_PERMISSION);

  const [disputeId, setDisputeId] = useState('');
  const [penaltyPoints, setPenaltyPoints] = useState('0.2');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  async function handleResolve(resolution: 'RESOLVED' | 'REJECTED') {
    if (!disputeId.trim()) {
      setError('Enter a valid Dispute UUID');
      return;
    }
    setError(null);
    setResultMsg(null);
    setLoading(true);
    try {
      const penaltyNum = Number(penaltyPoints);
      await adminRequest(`/api/v1/admin/disputes/${disputeId.trim()}/resolve`, {
        method: 'POST',
        body: JSON.stringify({
          resolution,
          ...(resolution === 'RESOLVED' && Number.isFinite(penaltyNum) && penaltyNum > 0
            ? { penaltyPoints: penaltyNum }
            : {}),
        }),
      });
      setResultMsg(`Dispute ${disputeId.trim()} marked as ${resolution}.`);
      setDisputeId('');
    } catch (err) {
      const info = describeAdminError(err, 'Failed to resolve dispute');
      if (info.kind === 'session') return; // The auth provider redirects to sign-in.
      setError(info.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">Dispute Resolution</h1>
          <Badge tone="warning">Admin Only</Badge>
        </div>
      </header>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} />
        </div>
      )}
      {resultMsg && (
        <div className="mb-6">
          <SuccessBanner message={resultMsg} />
        </div>
      )}

      {!available ? (
        <Card>
          <h2 className="text-sm font-bold text-slate-900">
            Resolution actions are hidden until the backend route exists
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            The permission registry marks this action as awaiting a backend route (
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
              {definition.method} {definition.path}
            </code>
            ), so the form is not rendered and no request is sent. Nothing is fabricated or marked
            locally.
          </p>
          <p className="mt-2 text-xs text-slate-500">{definition.verifiedIn}</p>
          <div className="mt-4 border-t border-slate-100 pt-4">
            <h3 className="text-sm font-bold text-slate-900">Evidence review route (CP-98)</h3>
            <p className="mt-1 text-sm text-slate-600">
              A review readiness shell exists at{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">
                /disputes/[disputeId]
              </code>
              . It is ADMIN-gated, fetches nothing and shows only blocked evidence, preservation and
              resolution-history information. The link uses a placeholder UUID for route testing
              only; no dispute lookup is attempted.
            </p>
            <Link
              href="/disputes/00000000-0000-4000-8000-000000000000"
              className="mt-3 inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2"
            >
              Open review readiness shell
            </Link>
          </div>
        </Card>
      ) : !canResolve ? (
        <EmptyState
          title="Permission required"
          description="A server-confirmed ADMIN session is required to resolve disputes."
        />
      ) : (
        <Card>
          <div className="grid gap-4">
            <p className="text-xs text-slate-500">
              Resolving applies the server-side decision; a <code>403 FORBIDDEN</code> response is
              reported as a permission denial and never retried as a session expiry.
            </p>
            <TextField
              id="dispute-id"
              label="Dispute UUID"
              value={disputeId}
              onChange={(e) => setDisputeId(e.target.value)}
              placeholder="00000000-0000-4000-8000-000000000000"
            />
            <TextField
              id="penalty-points"
              label="Reliability Penalty (0 - 5)"
              type="number"
              step="0.1"
              value={penaltyPoints}
              onChange={(e) => setPenaltyPoints(e.target.value)}
            />
            <div className="flex gap-3">
              <Button onClick={() => void handleResolve('RESOLVED')} disabled={loading}>
                Resolve (Apply Penalty)
              </Button>
              <Button
                variant="danger"
                onClick={() => void handleResolve('REJECTED')}
                disabled={loading}
              >
                Reject Dispute
              </Button>
            </div>
          </div>
        </Card>
      )}
    </main>
  );
}
