'use client';

import { useEffect, useState } from 'react';
import { HttpClient } from '@rozora/api-client';
import { PLATFORM_FEE_RATE } from '@rozora/constants';
import { createShiftFormSchema } from '@rozora/validation';
import { Button, SelectField, TextField } from '../../components/ui/form-controls';
import {
  Badge,
  Card,
  EmptyState,
  ErrorBanner,
  SkeletonCard,
  SuccessBanner,
} from '../../components/ui/primitives';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface StoreItem {
  id: string;
  name: string;
  addressLine: string;
}

interface ShiftItem {
  id: string;
  title: string;
  roleCategory?: string;
  status: string;
  hourlyWagePaise: number;
  totalWagePaise?: number;
  platformFeePaise?: number;
  gstPaise?: number;
  slotsTotal: number;
  slotsFilled?: number;
  startTime: string;
  endTime: string;
}

export default function EmployerDashboardPage() {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [editShiftTitle, setEditShiftTitle] = useState('');
  const [editMicroSop, setEditMicroSop] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'wage_desc' | 'wage_asc'>('newest');
  const [page, setPage] = useState(1);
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
  const [lastPublishedShift, setLastPublishedShift] = useState<ShiftItem | null>(null);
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
      const [storesRes, walletRes, shiftsRes] = await Promise.all([
        http.request<{ stores: StoreItem[] }>('/api/v1/employer/stores'),
        http.request<{ availablePaise: number }>('/api/v1/employer/wallet'),
        http.request<{ shifts: ShiftItem[] }>('/api/v1/employer/shifts'),
      ]);
      setStores(storesRes.stores);
      setShifts(shiftsRes.shifts);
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
      const res = await http.request<{ shift: ShiftItem }>('/api/v1/shifts', {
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
      setShifts((prev) => [res.shift, ...prev]);
      setLastPublishedShift(res.shift);
      setTitle('');
      setConfirmingPublish(false);
      setSuccessMsg('Shift published and server-calculated escrow locked.');
    } catch (err) {
      setConfirmingPublish(false);
      setError(err instanceof Error ? err.message : 'Failed to publish shift');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateShift(e: React.FormEvent, shiftId: string) {
    e.preventDefault();
    const trimmedTitle = editShiftTitle.trim();
    if (trimmedTitle.length < 3 || trimmedTitle.length > 120) {
      setError('Shift title must be between 3 and 120 characters');
      return;
    }
    const sopItems = editMicroSop
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (sopItems.length > 10 || sopItems.some((item) => item.length > 200)) {
      setError('Micro SOP can have at most 10 items, each up to 200 characters');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await http.request<{ shift: ShiftItem }>(`/api/v1/shifts/${shiftId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: trimmedTitle,
          microSop: sopItems,
        }),
      });
      setShifts((prev) => prev.map((s) => (s.id === shiftId ? res.shift : s)));
      setEditingShiftId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update shift');
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelShift(shiftId: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await http.request<{ shift: ShiftItem }>(`/api/v1/shifts/${shiftId}/cancel`, {
        method: 'POST',
      });
      setShifts((prev) => prev.map((s) => (s.id === shiftId ? res.shift : s)));
      if (editingShiftId === shiftId) setEditingShiftId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cancel shift');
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
        <div className="mb-6">
          <SuccessBanner message={successMsg} />
        </div>
      )}

      {loading && !hasLoaded ? (
        <div className="grid gap-4 md:grid-cols-2">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : stores.length === 0 ? (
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
                <span className="text-slate-600">Estimated Base Wages</span>
                <span className="tabular-nums font-semibold">
                  ₹{(baseWagePaise / 100).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Estimated Platform Fee + GST</span>
                <span className="tabular-nums font-semibold">₹{(feePaise / 100).toFixed(2)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-base font-bold">
                <span>Estimated Escrow Hold</span>
                <span className="tabular-nums text-teal-700">
                  ₹{(totalEscrowPaise / 100).toFixed(2)}
                </span>
              </div>
            </div>

            {lastPublishedShift &&
              lastPublishedShift.totalWagePaise !== undefined &&
              lastPublishedShift.platformFeePaise !== undefined &&
              lastPublishedShift.gstPaise !== undefined && (
                <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50/70 p-4 text-sm">
                  <div className="font-bold text-emerald-900">
                    Confirmed Server Charges ({lastPublishedShift.title})
                  </div>
                  <div className="mt-2 grid gap-1 text-emerald-950">
                    <div className="flex justify-between">
                      <span>Base Wages</span>
                      <span className="tabular-nums font-semibold">
                        ₹{(lastPublishedShift.totalWagePaise / 100).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Platform Fee</span>
                      <span className="tabular-nums font-semibold">
                        ₹{(lastPublishedShift.platformFeePaise / 100).toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>GST</span>
                      <span className="tabular-nums font-semibold">
                        ₹{(lastPublishedShift.gstPaise / 100).toFixed(2)}
                      </span>
                    </div>
                    <div className="mt-1 flex justify-between border-t border-emerald-200 pt-1 font-bold">
                      <span>Server Total Locked</span>
                      <span className="tabular-nums">
                        ₹
                        {(
                          (lastPublishedShift.totalWagePaise +
                            lastPublishedShift.platformFeePaise +
                            lastPublishedShift.gstPaise) /
                          100
                        ).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              )}
          </Card>
        </div>
      )}

      {hasLoaded && (
        <section aria-label="Employer shifts" className="mt-10 grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">Your Shifts ({shifts.length})</h2>
            <Button
              variant="secondary"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
                setSortBy('newest');
                setPage(1);
              }}
            >
              Reset Filters
            </Button>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <TextField
              id="shift-search"
              label="Search Shifts"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Title or role category..."
            />
            <SelectField
              id="shift-status-filter"
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">OPEN</option>
              <option value="FILLED">FILLED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </SelectField>
            <SelectField
              id="shift-sort"
              label="Sort By"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'newest' | 'wage_desc' | 'wage_asc');
                setPage(1);
              }}
            >
              <option value="newest">Newest First</option>
              <option value="wage_desc">Wage: High to Low</option>
              <option value="wage_asc">Wage: Low to High</option>
            </SelectField>
          </div>

          {(() => {
            const q = searchQuery.trim().toLowerCase();
            const filtered = shifts
              .filter((s) => (statusFilter === 'ALL' ? true : s.status === statusFilter))
              .filter(
                (s) =>
                  !q ||
                  s.title.toLowerCase().includes(q) ||
                  (s.roleCategory ?? '').toLowerCase().includes(q),
              )
              .sort((a, b) => {
                if (sortBy === 'wage_desc') return b.hourlyWagePaise - a.hourlyWagePaise;
                if (sortBy === 'wage_asc') return a.hourlyWagePaise - b.hourlyWagePaise;
                return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
              });
            const pageSize = 5;
            const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
            const currentPage = Math.min(page, totalPages);
            const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            if (filtered.length === 0) {
              return (
                <EmptyState
                  title="No matching shifts"
                  description="Try adjusting your search or status filter."
                />
              );
            }

            return (
              <div className="grid gap-3">
                {paginated.map((s) => {
                  const isEditable = s.status === 'OPEN' || s.status === 'FILLED';
                  return (
                    <Card key={s.id} className="grid gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">{s.title}</span>
                            <Badge tone={s.status === 'CANCELLED' ? 'danger' : 'success'}>
                              {s.status}
                            </Badge>
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {s.roleCategory ?? 'general'} • ₹{(s.hourlyWagePaise / 100).toFixed(0)}
                            /hr • {s.slotsFilled ?? 0}/{s.slotsTotal} claimed (
                            {Math.max(0, s.slotsTotal - (s.slotsFilled ?? 0))} open) •{' '}
                            {new Date(s.startTime).toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="secondary"
                            disabled={loading}
                            onClick={() => {
                              setTitle(s.title);
                              if (s.roleCategory) setRoleCategory(s.roleCategory);
                              setHourlyWageInr(String(Math.round(s.hourlyWagePaise / 100)));
                              const hours = Math.max(
                                1,
                                Math.round(
                                  (new Date(s.endTime).getTime() -
                                    new Date(s.startTime).getTime()) /
                                    3600_000,
                                ),
                              );
                              setDurationHours(String(hours));
                              setSlotsTotal(String(s.slotsTotal));
                              setConfirmingPublish(false);
                              setSuccessMsg('Shift details copied to Create Shift form.');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                          >
                            Duplicate
                          </Button>
                          {isEditable ? (
                            <>
                              <Button
                                variant="secondary"
                                disabled={loading}
                                onClick={() => {
                                  setEditingShiftId(s.id);
                                  setEditShiftTitle(s.title);
                                  setEditMicroSop('');
                                  setError(null);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="secondary"
                                disabled={loading}
                                onClick={() => handleCancelShift(s.id)}
                              >
                                Cancel Shift
                              </Button>
                            </>
                          ) : (
                            <span className="text-xs font-medium text-slate-400">Locked</span>
                          )}
                        </div>
                      </div>
                      {editingShiftId === s.id && (
                        <form
                          onSubmit={(e) => handleUpdateShift(e, s.id)}
                          className="grid gap-3 border-t border-slate-200 pt-3"
                        >
                          <div className="grid gap-3 md:grid-cols-2">
                            <TextField
                              id={`edit-shift-title-${s.id}`}
                              label="Shift Title"
                              value={editShiftTitle}
                              onChange={(e) => setEditShiftTitle(e.target.value)}
                              required
                            />
                            <TextField
                              id={`edit-shift-sop-${s.id}`}
                              label="Micro SOP (comma-separated)"
                              value={editMicroSop}
                              onChange={(e) => setEditMicroSop(e.target.value)}
                              placeholder="Check stock, Scan QR at counter"
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button type="submit" disabled={loading}>
                              Save Shift
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => setEditingShiftId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      )}
                    </Card>
                  );
                })}
                <div className="flex items-center justify-between pt-2 text-sm">
                  <span className="text-slate-600">
                    Page {currentPage} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {hasLoaded && (
        <section aria-label="Employer shifts" className="mt-10 grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">Your Shifts ({shifts.length})</h2>
            <Button
              variant="secondary"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('ALL');
                setSortBy('newest');
                setPage(1);
              }}
            >
              Reset Filters
            </Button>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            <TextField
              id="shift-search"
              label="Search Shifts"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Title or role category..."
            />
            <SelectField
              id="shift-status-filter"
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">OPEN</option>
              <option value="FILLED">FILLED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="CANCELLED">CANCELLED</option>
            </SelectField>
            <SelectField
              id="shift-sort"
              label="Sort By"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as 'newest' | 'wage_desc' | 'wage_asc');
                setPage(1);
              }}
            >
              <option value="newest">Newest First</option>
              <option value="wage_desc">Wage: High to Low</option>
              <option value="wage_asc">Wage: Low to High</option>
            </SelectField>
          </div>

          {(() => {
            const q = searchQuery.trim().toLowerCase();
            const filtered = shifts
              .filter((s) => (statusFilter === 'ALL' ? true : s.status === statusFilter))
              .filter(
                (s) =>
                  !q ||
                  s.title.toLowerCase().includes(q) ||
                  (s.roleCategory ?? '').toLowerCase().includes(q),
              )
              .sort((a, b) => {
                if (sortBy === 'wage_desc') return b.hourlyWagePaise - a.hourlyWagePaise;
                if (sortBy === 'wage_asc') return a.hourlyWagePaise - b.hourlyWagePaise;
                return new Date(b.startTime).getTime() - new Date(a.startTime).getTime();
              });
            const pageSize = 5;
            const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
            const currentPage = Math.min(page, totalPages);
            const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

            if (filtered.length === 0) {
              return (
                <EmptyState
                  title="No matching shifts"
                  description="Try adjusting your search or status filter."
                />
              );
            }

            return (
              <div className="grid gap-3">
                {paginated.map((s) => {
                  const isEditable = s.status === 'OPEN' || s.status === 'FILLED';
                  return (
                    <Card key={s.id} className="grid gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900">{s.title}</span>
                            <Badge tone={s.status === 'CANCELLED' ? 'danger' : 'success'}>
                              {s.status}
                            </Badge>
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {s.roleCategory ?? 'general'} • ₹{(s.hourlyWagePaise / 100).toFixed(0)}
                            /hr • {s.slotsFilled ?? 0}/{s.slotsTotal} claimed (
                            {Math.max(0, s.slotsTotal - (s.slotsFilled ?? 0))} open) •{' '}
                            {new Date(s.startTime).toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="secondary"
                            disabled={loading}
                            onClick={() => {
                              setTitle(s.title);
                              if (s.roleCategory) setRoleCategory(s.roleCategory);
                              setHourlyWageInr(String(Math.round(s.hourlyWagePaise / 100)));
                              const hours = Math.max(
                                1,
                                Math.round(
                                  (new Date(s.endTime).getTime() -
                                    new Date(s.startTime).getTime()) /
                                    3600_000,
                                ),
                              );
                              setDurationHours(String(hours));
                              setSlotsTotal(String(s.slotsTotal));
                              setConfirmingPublish(false);
                              setSuccessMsg('Shift details copied to Create Shift form.');
                              window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                          >
                            Duplicate
                          </Button>
                          {isEditable ? (
                            <>
                              <Button
                                variant="secondary"
                                disabled={loading}
                                onClick={() => {
                                  setEditingShiftId(s.id);
                                  setEditShiftTitle(s.title);
                                  setEditMicroSop('');
                                  setError(null);
                                }}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="secondary"
                                disabled={loading}
                                onClick={() => handleCancelShift(s.id)}
                              >
                                Cancel Shift
                              </Button>
                            </>
                          ) : (
                            <span className="text-xs font-medium text-slate-400">Locked</span>
                          )}
                        </div>
                      </div>
                      {editingShiftId === s.id && (
                        <form
                          onSubmit={(e) => handleUpdateShift(e, s.id)}
                          className="grid gap-3 border-t border-slate-200 pt-3"
                        >
                          <div className="grid gap-3 md:grid-cols-2">
                            <TextField
                              id={`edit-shift-title-${s.id}`}
                              label="Shift Title"
                              value={editShiftTitle}
                              onChange={(e) => setEditShiftTitle(e.target.value)}
                              required
                            />
                            <TextField
                              id={`edit-shift-sop-${s.id}`}
                              label="Micro SOP (comma-separated)"
                              value={editMicroSop}
                              onChange={(e) => setEditMicroSop(e.target.value)}
                              placeholder="Check stock, Scan QR at counter"
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button type="submit" disabled={loading}>
                              Save Shift
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              onClick={() => setEditingShiftId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </form>
                      )}
                    </Card>
                  );
                })}
                <div className="flex items-center justify-between pt-2 text-sm">
                  <span className="text-slate-600">
                    Page {currentPage} of {totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>
      )}
    </main>
  );
}
