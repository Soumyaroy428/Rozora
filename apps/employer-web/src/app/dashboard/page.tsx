'use client';

import { useEffect, useState } from 'react';
import { HttpClient } from '@rozora/api-client';
import { PLATFORM_FEE_RATE } from '@rozora/constants';
import { createShiftFormSchema } from '@rozora/validation';
import { Button, SelectField, TextField } from '../../components/ui/form-controls';
import { Card, EmptyState, ErrorBanner } from '../../components/ui/primitives';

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
  const [roleCategory, setRoleCategory] = useState('retail_associate');
  const [minTrustTier, setMinTrustTier] = useState('1');
  const [hourlyWageInr, setHourlyWageInr] = useState('120');
  const [durationHours, setDurationHours] = useState('4');
  const [slotsTotal, setSlotsTotal] = useState('2');
  const [walletPaise, setWalletPaise] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmingPublish, setConfirmingPublish] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    void handleLoadDashboard();
  }, []);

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
      setHasLoaded(true);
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

    if (roleCategory.trim().length < 2 || roleCategory.trim().length > 40) {
      setError('Role category must be between 2 and 40 characters');
      return;
    }

    if (!confirmingPublish) {
      setConfirmingPublish(true);
      return;
    }

    setLoading(true);
    try {
      const startTime = new Date(Date.now() + 3600_000).toISOString();
      const endTime = new Date(Date.now() + (1 + hoursNum) * 3600_000).toISOString();
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `shift-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      await http.request('/api/v1/shifts', {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          storeId: parsed.data.storeId,
          title: parsed.data.title,
          roleCategory: roleCategory.trim(),
          minTrustTier: Number(minTrustTier) === 2 ? 2 : 1,
          hourlyWagePaise: parsed.data.hourlyWageInr * 100,
          slotsTotal: parsed.data.slotsTotal,
          startTime,
          endTime,
        }),
      });
      setTitle('');
      setConfirmingPublish(false);
      setSuccessMsg('Shift published and escrow locked.');
    } catch (err) {
      setConfirmingPublish(false);
      setError(err instanceof Error ? err.message : 'Failed to publish shift');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Employer Dashboard
          </h1>
          <p className="text-sm text-slate-600">
            Live overview of stores, wallet, and shift escrow
          </p>
        </div>
        <Button variant="secondary" onClick={handleLoadDashboard} disabled={loading}>
          {loading ? 'Loading...' : 'Refresh Data'}
        </Button>
      </header>

      <section aria-label="Key metrics" className="mb-8 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Wallet Balance
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-950 tabular-nums">
            {walletPaise !== null ? `₹${(walletPaise / 100).toFixed(2)}` : loading ? '...' : '—'}
          </div>
          <div className="mt-1 text-xs text-emerald-700">Available for shift escrow</div>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Active Stores
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-950 tabular-nums">
            {hasLoaded ? stores.length : loading ? '...' : '—'}
          </div>
          <div className="mt-1 text-xs text-amber-700">Registered employer outlets</div>
        </div>
        <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-sky-700">
            Draft Escrow
          </div>
          <div className="mt-2 text-2xl font-extrabold text-sky-950 tabular-nums">
            ₹{(totalEscrowPaise / 100).toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-sky-700">Estimated lock for current form</div>
        </div>
      </section>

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
              <div className="grid grid-cols-2 gap-3">
                <TextField
                  id="shift-role"
                  label="Role Category"
                  value={roleCategory}
                  onChange={(e) => setRoleCategory(e.target.value)}
                  placeholder="retail_associate"
                />
                <SelectField
                  id="shift-trust-tier"
                  label="Min Trust Tier"
                  value={minTrustTier}
                  onChange={(e) => setMinTrustTier(e.target.value)}
                >
                  <option value="1">Tier 1 (Standard)</option>
                  <option value="2">Tier 2 (Verified)</option>
                </SelectField>
              </div>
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
              {confirmingPublish ? (
                <div className="grid gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-xs font-semibold text-amber-900">
                    Confirm publishing this shift and locking ₹{(totalEscrowPaise / 100).toFixed(2)}{' '}
                    in escrow?
                  </p>
                  <div className="flex gap-2">
                    <Button type="submit" disabled={loading}>
                      {loading ? 'Publishing...' : 'Confirm & Lock Escrow'}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={loading}
                      onClick={() => setConfirmingPublish(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button type="submit" disabled={loading}>
                  Publish Shift &amp; Lock Escrow
                </Button>
              )}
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
