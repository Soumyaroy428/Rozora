'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAdminAuth } from '../components/admin-auth-provider';
import { useAdminPermission } from '../components/admin-permission';
import { Button } from '../components/ui/form-controls';
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  SkeletonCard,
  SuccessBanner,
} from '../components/ui/primitives';
import { adminRequest } from '../lib/admin-api';
import { describeAdminError } from '../lib/admin-errors';
import { getPermissionDefinition, isPermissionAvailable } from '../lib/permissions';

interface PendingKycItem {
  userId: string;
  phone: string;
  kycStatus: string;
}

const QUEUE_PERMISSION = 'kyc.pending.read' as const;
const REVIEW_PERMISSION = 'kyc.review.write' as const;

export default function AdminConsolePage() {
  const { user } = useAdminAuth();
  const canReview = useAdminPermission(REVIEW_PERMISSION);
  const queueAvailable = isPermissionAvailable(QUEUE_PERMISSION);

  const [queue, setQueue] = useState<PendingKycItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(!queueAvailable);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadPendingKyc = useCallback(async () => {
    if (!queueAvailable) return;
    setError(null);
    setStatusMsg(null);
    setUnavailable(false);
    setLoading(true);
    try {
      const res = await adminRequest<{ items: PendingKycItem[] }>('/api/v1/admin/kyc/pending');
      setQueue(res.items);
    } catch (err) {
      const info = describeAdminError(err, 'Failed to load pending KYC');
      if (info.kind === 'session') return; // The auth provider redirects to sign-in.
      if (info.kind === 'unavailable') {
        setUnavailable(true);
        setQueue([]);
        return;
      }
      setError(info.message);
    } finally {
      setLoading(false);
    }
  }, [queueAvailable]);

  useEffect(() => {
    void loadPendingKyc();
  }, [loadPendingKyc]);

  async function handleReview(userId: string, decision: 'VERIFIED' | 'REJECTED') {
    if (!canReview) return;
    setError(null);
    setStatusMsg(null);
    try {
      await adminRequest(`/api/v1/admin/kyc/${userId}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      setQueue((prev) => prev.filter((item) => item.userId !== userId));
      setStatusMsg(`User ${userId} marked as ${decision}.`);
    } catch (err) {
      const info = describeAdminError(err, 'Failed to review KYC');
      if (info.kind === 'session') return;
      setError(info.message);
    }
  }

  const queueDefinition = getPermissionDefinition(QUEUE_PERMISSION);
  const reviewDefinition = getPermissionDefinition(REVIEW_PERMISSION);

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">KYC Review Queue</h1>
          <Badge tone="warning">Operations Console</Badge>
        </div>
        <div className="flex items-center gap-3">
          {user?.phone && (
            <span className="font-mono text-xs text-slate-500" aria-label="Signed-in admin phone">
              {user.phone}
            </span>
          )}
          <Button
            variant="secondary"
            onClick={() => void loadPendingKyc()}
            disabled={loading || !queueAvailable}
            title={queueAvailable ? undefined : 'Backend route not registered yet'}
          >
            {loading ? 'Refreshing…' : 'Refresh Queue'}
          </Button>
        </div>
      </header>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} />
        </div>
      )}
      {statusMsg && (
        <div className="mb-6">
          <SuccessBanner message={statusMsg} />
        </div>
      )}

      {unavailable ? (
        <Card>
          <h2 className="text-sm font-bold text-slate-900">
            KYC queue actions are hidden until the backend routes exist
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            The permission registry marks these actions as awaiting a backend route, so no request
            is sent and nothing is fabricated or marked locally. When the API ships, flip the entry
            in{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">src/lib/permissions.ts</code>{' '}
            to <code>enforced</code> and the queue/actions appear.
          </p>
          <dl className="mt-4 grid gap-2 text-xs">
            <div className="flex items-center justify-between gap-4 rounded-lg bg-slate-50 px-3 py-2">
              <dt className="font-semibold text-slate-700">{queueDefinition.action}</dt>
              <dd>
                <Badge tone="warning">
                  {queueDefinition.method} {queueDefinition.path}
                </Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 rounded-lg bg-slate-50 px-3 py-2">
              <dt className="font-semibold text-slate-700">{reviewDefinition.action}</dt>
              <dd>
                <Badge tone="warning">
                  {reviewDefinition.method} {reviewDefinition.path}
                </Badge>
              </dd>
            </div>
          </dl>
        </Card>
      ) : loading && queue.length === 0 ? (
        <div className="grid gap-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : queue.length === 0 ? (
        <EmptyState
          title="No pending KYC submissions"
          description="All worker and employer KYC submissions have been reviewed."
        />
      ) : (
        <div className="grid gap-4">
          {queue.map((item) => (
            <Card key={item.userId} className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-900">{item.phone}</div>
                <div className="text-xs text-slate-500">User ID: {item.userId}</div>
              </div>
              {canReview ? (
                <div className="flex gap-2">
                  <Button onClick={() => void handleReview(item.userId, 'VERIFIED')}>
                    Approve
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => void handleReview(item.userId, 'REJECTED')}
                  >
                    Reject
                  </Button>
                </div>
              ) : (
                <Badge tone="neutral">Read-only — review permission required</Badge>
              )}
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
