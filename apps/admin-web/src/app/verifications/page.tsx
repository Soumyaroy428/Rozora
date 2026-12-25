'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge, Card, EmptyState, ErrorBanner } from '../../components/ui/primitives';
import { adminRequest } from '../../lib/admin-api';

type ManualStatus = 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';

interface AdminVerificationItem {
  id: string;
  workerId: string;
  verificationReference: string;
  verificationMethod: string;
  verificationStatus: ManualStatus;
  documentType: string;
  secureDocumentReferences: string[];
  consentVersion: string;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedById: string | null;
  rejectionReason: string | null;
  internalNote: string | null;
  resubmissionRequired: boolean;
}

const STATUS_FILTERS: Array<{ value: '' | ManualStatus; label: string }> = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'UNDER_REVIEW', label: 'Under Review' },
  { value: 'VERIFIED', label: 'Verified' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'RESUBMISSION_REQUIRED', label: 'Resubmission Required' },
];

function statusTone(status: ManualStatus): 'warning' | 'success' | 'danger' | 'neutral' {
  if (status === 'VERIFIED') return 'success';
  if (status === 'REJECTED') return 'danger';
  if (status === 'PENDING' || status === 'RESUBMISSION_REQUIRED') return 'warning';
  return 'neutral';
}

export default function AdminVerificationsPage() {
  const [items, setItems] = useState<AdminVerificationItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'' | ManualStatus>('PENDING');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (statusFilter) params.set('status', statusFilter);
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
    const qs = params.toString();
    try {
      const res = await adminRequest<{ verifications: AdminVerificationItem[] }>(
        `/api/v1/admin/verifications${qs ? `?${qs}` : ''}`,
      );
      setItems(res.verifications);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load verification queue.');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  async function handleDecision(
    item: AdminVerificationItem,
    decision: 'APPROVE' | 'REJECT' | 'REQUEST_RESUBMISSION',
  ) {
    setError(null);
    const rejectionReason = reasons[item.id]?.trim();
    if ((decision === 'REJECT' || decision === 'REQUEST_RESUBMISSION') && !rejectionReason) {
      setError('Enter a clear public reason before rejecting or requesting resubmission.');
      return;
    }
    setBusyId(item.id);
    try {
      await adminRequest(`/api/v1/admin/verifications/${item.id}/decision`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          ...(rejectionReason ? { rejectionReason } : {}),
          ...(notes[item.id]?.trim() ? { internalNote: notes[item.id]!.trim() } : {}),
        }),
      });
      await loadQueue();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decision failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleViewDocument(item: AdminVerificationItem, objectKey: string) {
    setError(null);
    try {
      const res = await adminRequest<{ url: string }>(
        `/api/v1/admin/verifications/${item.id}/document-url`,
        {
          method: 'POST',
          body: JSON.stringify({ objectKey }),
        },
      );
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open document link.');
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Identity Verification Queue</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manual-first MVP review console. Actions are RBAC-enforced and logged to the audit
            trail.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadQueue()}
          disabled={loading}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search reference (VER-...)"
          className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
        />
        <div className="flex flex-wrap gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                statusFilter === f.value
                  ? 'bg-teal-700 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      {!loading && items.length === 0 ? (
        <EmptyState
          title="No verification submissions"
          description="No worker verification records match the current filter."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const busy = busyId === item.id;
            const canDecide =
              item.verificationStatus === 'PENDING' || item.verificationStatus === 'UNDER_REVIEW';
            return (
              <Card key={item.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      {item.verificationReference} · {item.documentType}
                    </div>
                    <div className="text-xs text-slate-500">
                      Worker ID: {item.workerId} · Method: {item.verificationMethod} · Consent:{' '}
                      {item.consentVersion}
                    </div>
                  </div>
                  <Badge tone={statusTone(item.verificationStatus)}>
                    {item.verificationStatus}
                  </Badge>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(item.secureDocumentReferences ?? []).map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => void handleViewDocument(item, key)}
                      className="rounded-md border border-teal-700 px-3 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                    >
                      Open secure document
                    </button>
                  ))}
                </div>

                {item.rejectionReason && (
                  <p className="text-xs text-red-700">Public reason: {item.rejectionReason}</p>
                )}
                {item.internalNote && (
                  <p className="text-xs text-slate-600">Internal note: {item.internalNote}</p>
                )}
                {item.reviewedById && (
                  <p className="text-xs text-slate-500">
                    Reviewed by: {item.reviewedById}{' '}
                    {item.reviewedAt ? `at ${new Date(item.reviewedAt).toLocaleString()}` : ''}
                  </p>
                )}

                {canDecide && (
                  <div className="grid gap-2 border-t border-slate-200 pt-3 md:grid-cols-2">
                    <input
                      type="text"
                      value={reasons[item.id] ?? ''}
                      onChange={(e) =>
                        setReasons((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      placeholder="Public reason (required for reject / resubmit)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                    <input
                      type="text"
                      value={notes[item.id] ?? ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                      placeholder="Internal admin note (never shown to worker)"
                      className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
                    />
                    <div className="flex flex-wrap gap-2 md:col-span-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDecision(item, 'APPROVE')}
                        className="rounded-lg bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDecision(item, 'REQUEST_RESUBMISSION')}
                        className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                      >
                        Request Resubmission
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDecision(item, 'REJECT')}
                        className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </main>
  );
}
