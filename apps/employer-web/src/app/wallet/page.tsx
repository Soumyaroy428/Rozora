'use client';

import { useEffect, useState } from 'react';
import { HttpClient } from '@rozora/api-client';
import { Button, TextField } from '../../components/ui/form-controls';
import { Badge, Card, ErrorBanner, SuccessBanner } from '../../components/ui/primitives';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function EmployerWalletPage() {
  const [availablePaise, setAvailablePaise] = useState<number | null>(null);
  const [escrowPaise, setEscrowPaise] = useState<number | null>(null);
  const [amountInr, setAmountInr] = useState('1000');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    void loadWallet();
  }, []);

  async function loadWallet() {
    setError(null);
    setLoading(true);
    try {
      const res = await http.request<{ availablePaise: number; escrowPaise: number }>(
        '/api/v1/employer/wallet',
      );
      setAvailablePaise(res.availablePaise);
      setEscrowPaise(res.escrowPaise);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load wallet');
    } finally {
      setLoading(false);
    }
  }

  async function handleTopUp(e: React.FormEvent) {
    e.preventDefault();
    const amountNum = Number(amountInr);
    if (!Number.isFinite(amountNum) || amountNum < 100) {
      setError('Minimum top-up is ₹100');
      return;
    }
    setError(null);
    setStatusMsg(null);
    setLoading(true);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `topup-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      await http.request('/api/v1/wallet/topup', {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ amountPaise: Math.round(amountNum * 100) }),
      });
      setStatusMsg(`Top-up order created for ₹${amountNum.toFixed(2)}.`);
      await loadWallet();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Top-up failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-extrabold text-slate-900">Wallet &amp; Escrow</h1>
          <Badge tone="success">INR Ledger</Badge>
        </div>
        <Button variant="secondary" onClick={loadWallet} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh Balance'}
        </Button>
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

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-emerald-200 bg-emerald-50/50">
          <div className="text-xs font-bold text-emerald-700 uppercase">Available Balance</div>
          <div className="mt-2 text-3xl font-extrabold text-emerald-950 tabular-nums">
            {availablePaise !== null
              ? `₹${(availablePaise / 100).toFixed(2)}`
              : loading
                ? '...'
                : '—'}
          </div>
          <div className="mt-4 text-xs font-bold text-teal-700 uppercase">Escrow Locked</div>
          <div className="mt-1 text-xl font-bold text-teal-800 tabular-nums">
            {escrowPaise !== null ? `₹${(escrowPaise / 100).toFixed(2)}` : loading ? '...' : '—'}
          </div>
        </Card>

        <Card>
          <form onSubmit={handleTopUp} className="grid gap-4">
            <h2 className="text-lg font-bold text-slate-900">Add Funds</h2>
            <TextField
              id="topup-amount"
              label="Amount (INR)"
              type="number"
              min={100}
              value={amountInr}
              onChange={(e) => setAmountInr(e.target.value)}
            />
            <Button type="submit" disabled={loading}>
              {loading ? 'Processing...' : 'Top Up Wallet'}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
}
