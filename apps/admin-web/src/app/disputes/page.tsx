'use client';

import { useState } from 'react';
import { HttpClient } from '@rozora/api-client';
import { Button, TextField } from '../../components/ui/form-controls';
import { Badge, Card, ErrorBanner } from '../../components/ui/primitives';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function AdminDisputesPage() {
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
      await http.request(`/api/v1/admin/disputes/${disputeId.trim()}/resolve`, {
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
      setError(err instanceof Error ? err.message : 'Failed to resolve dispute');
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
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {resultMsg}
        </div>
      )}

      <Card>
        <div className="grid gap-4">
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
            <Button onClick={() => handleResolve('RESOLVED')} disabled={loading}>
              Resolve (Apply Penalty)
            </Button>
            <Button variant="danger" onClick={() => handleResolve('REJECTED')} disabled={loading}>
              Reject Dispute
            </Button>
          </div>
        </div>
      </Card>
    </main>
  );
}
