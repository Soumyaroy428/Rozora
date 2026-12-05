'use client';

import { useState } from 'react';
import { HttpClient } from '@rozora/api-client';
import { PLATFORM_FEE_RATE } from '@rozora/constants';
import { createShiftFormSchema } from '@rozora/validation';
import { Button, SelectField, TextField } from '../../components/ui/form-controls';
import { Badge, Card, EmptyState, ErrorBanner } from '../../components/ui/primitives';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface StoreItem {
  id: string;
  name: string;
  addressLine: string;
}

export default function EmployerDashboardPage() {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [storeId, setStoreId] = useState('');
  const [title, setTitle] = useState('');
  const [hourlyWageInr, setHourlyWageInr] = useState('120');
  const [durationHours, setDurationHours] = useState('4');
  const [slotsTotal, setSlotsTotal] = useState('2');
  const [walletPaise, setWalletPaise] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const wageNum = Number(hourlyWageInr) || 0;
  const hoursNum = Number(durationHours) || 0;
  const slotsNum = Number(slotsTotal) || 0;
  const baseWagePaise = wageNum * 100 * hoursNum * slotsNum;
  const feePaise = Math.round(baseWagePaise * PLATFORM_FEE_RATE);
  const totalEscrowPaise = baseWagePaise + feePaise;

  async function handleLoadDashboard() {
    setError(null);
    setLoading(true);
    try {
      const [storesRes, walletRes] = await Promise.all([
        http.request<{ stores: StoreItem[] }>('/api/v1/employer/stores'),
        http.request<{ availablePaise: number }>('/api/v1/employer/wallet'),
      ]);
      setStores(storesRes.stores);
      if (storesRes.stores[0]) setStoreId(storesRes.stores[0].id);
      setWalletPaise(walletRes.availablePaise);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in first to load live store data');
    } finally {
      setLoading(false);
    }
  }

  async function handlePublishShift(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const parsed = createShiftFormSchema.safeParse({
      storeId,
      title: title.trim(),
      hourlyWageInr: wageNum,
      durationHours: hoursNum,
      slotsTotal: slotsNum,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid shift form');
      return;
    }

    setLoading(true);
    try {
      const startAt = new Date(Date.now() + 3600_000).toISOString();
      const endAt = new Date(Date.now() + (1 + hoursNum) * 3600_000).toISOString();
      await http.request('/api/v1/shifts', {
        method: 'POST',
        body: JSON.stringify({
          storeId: parsed.data.storeId,
          title: parsed.data.title,
          hourlyWagePaise: parsed.data.hourlyWageInr * 100,
          slotsTotal: parsed.data.slotsTotal,
          startAt,
          endAt,
        }),
      });
      setTitle('');
      setSuccessMsg('Shift published and escrow locked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish shift');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Employer Dashboard</h1>
          <p className="text-sm text-slate-600">Create job posts and monitor escrow balance</p>
        </div>
        <div className="flex items-center gap-4">
          {walletPaise !== null && (
            <Badge tone="success">
              <span className="tabular-nums">Wallet: ₹{(walletPaise / 100).toFixed(2)}</span>
            </Badge>
          )}
          <Button variant="secondary" onClick={handleLoadDashboard} disabled={loading}>
            {loading ? 'Loading...' : 'Sync Live Data'}
          </Button>
        </div>
      </header>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} />
        </div>
      )}
      {successMsg && (
        <div className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {successMsg}
        </div>
      )}

      {stores.length === 0 ? (
        <EmptyState
          title="No stores loaded"
          description="Click Sync Live Data after signing in to load your registered stores and wallet."
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <form onSubmit={handlePublishShift} className="grid gap-4">
              <h2 className="text-lg font-bold text-slate-900">Create Job Post</h2>
              <SelectField
                id="shift-store"
                label="Store"
                value={storeId}
                onChange={(e) => setStoreId(e.target.value)}
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </SelectField>
              <TextField
                id="shift-title"
                label="Job Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Dark Store Picker"
              />
              <div className="grid grid-cols-3 gap-3">
                <TextField
                  id="shift-wage"
                  label="Wage/Hr (₹)"
                  type="number"
                  value={hourlyWageInr}
                  onChange={(e) => setHourlyWageInr(e.target.value)}
                />
                <TextField
                  id="shift-hours"
                  label="Hours"
                  type="number"
                  value={durationHours}
                  onChange={(e) => setDurationHours(e.target.value)}
                />
                <TextField
                  id="shift-slots"
                  label="Workers"
                  type="number"
                  value={slotsTotal}
                  onChange={(e) => setSlotsTotal(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={loading}>
                Publish Shift &amp; Lock Escrow
              </Button>
            </form>
          </Card>

          <Card>
            <h2 className="mb-4 text-lg font-bold text-slate-900">Escrow Breakdown</h2>
            <div className="grid gap-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Base Wages</span>
                <span className="tabular-nums font-semibold">
                  ₹{(baseWagePaise / 100).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Platform Fee + GST</span>
                <span className="tabular-nums font-semibold">₹{(feePaise / 100).toFixed(2)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-base font-bold">
                <span>Total Escrow Hold</span>
                <span className="tabular-nums text-indigo-600">
                  ₹{(totalEscrowPaise / 100).toFixed(2)}
                </span>
              </div>
            </div>
          </Card>
        </div>
      )}
    </main>
  );
}
