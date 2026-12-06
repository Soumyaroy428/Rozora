'use client';

import { useEffect, useState } from 'react';
import { HttpClient } from '@rozora/api-client';
import { DEFAULT_GEOFENCE_RADIUS_M, QR_TOTP_PERIOD_SECONDS } from '@rozora/constants';
import { Button, TextField } from '../../components/ui/form-controls';
import { Badge, Card, EmptyState, ErrorBanner } from '../../components/ui/primitives';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface StoreItem {
  id: string;
  name: string;
  hubSlug?: string;
  addressLine: string;
  gstin?: string | null;
  lat?: number;
  lng?: number;
  geofenceRadiusM: number;
}

export default function EmployerStoresPage() {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [activeQrStore, setActiveQrStore] = useState<StoreItem | null>(null);
  const [fullscreenQr, setFullscreenQr] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(QR_TOTP_PERIOD_SECONDS);
  const [name, setName] = useState('');
  const [hubSlug, setHubSlug] = useState('kolkata-sector-v');
  const [addressLine, setAddressLine] = useState('');
  const [gstin, setGstin] = useState('');
  const [lat, setLat] = useState('22.5726');
  const [lng, setLng] = useState('88.432');
  const [geofenceRadiusM, setGeofenceRadiusM] = useState(String(DEFAULT_GEOFENCE_RADIUS_M));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editGstin, setEditGstin] = useState('');
  const [editRadius, setEditRadius] = useState('');

  useEffect(() => {
    void loadStores();
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (secondsLeft === 0 && activeQrStore) {
      void handleFetchQr(activeQrStore);
    }
  }, [secondsLeft, activeQrStore]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setFullscreenQr(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  async function loadStores() {
    setError(null);
    setLoading(true);
    try {
      const res = await http.request<{ stores: StoreItem[] }>('/api/v1/employer/stores');
      setStores(res.stores);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load stores');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateStore(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedHub = hubSlug.trim();
    const trimmedAddress = addressLine.trim();
    const trimmedGstin = gstin.trim().toUpperCase();
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    const parsedRadius = Number(geofenceRadiusM);

    if (trimmedName.length < 2 || trimmedName.length > 150) {
      setError('Store name must be between 2 and 150 characters');
      return;
    }
    if (trimmedHub.length < 2 || trimmedHub.length > 50) {
      setError('Hub slug must be between 2 and 50 characters');
      return;
    }
    if (trimmedAddress.length < 5 || trimmedAddress.length > 500) {
      setError('Address must be between 5 and 500 characters');
      return;
    }
    if (trimmedGstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(trimmedGstin)) {
      setError('Invalid GSTIN format');
      return;
    }
    if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      setError('Latitude must be between -90 and 90');
      return;
    }
    if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
      setError('Longitude must be between -180 and 180');
      return;
    }
    if (!Number.isInteger(parsedRadius) || parsedRadius < 30 || parsedRadius > 500) {
      setError('Geofence radius must be an integer between 30 and 500 meters');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: trimmedName,
        hubSlug: trimmedHub,
        addressLine: trimmedAddress,
        lat: parsedLat,
        lng: parsedLng,
        geofenceRadiusM: parsedRadius,
      };
      if (trimmedGstin) payload.gstin = trimmedGstin;

      const res = await http.request<{ store: StoreItem }>('/api/v1/employer/stores', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStores((prev) => [res.store, ...prev]);
      setName('');
      setAddressLine('');
      setGstin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create store');
    } finally {
      setLoading(false);
    }
  }

  async function handleFetchQr(store: StoreItem) {
    setError(null);
    try {
      const res = await http.request<{ totpCode: string }>(
        `/api/v1/employer/stores/${store.id}/qr-seed`,
      );
      setQrCode(res.totpCode);
      setActiveQrStore(store);
      setSecondsLeft(QR_TOTP_PERIOD_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch QR seed');
    }
  }

  function startEdit(store: StoreItem) {
    setEditingId(store.id);
    setEditName(store.name);
    setEditAddress(store.addressLine);
    setEditGstin(store.gstin ?? '');
    setEditRadius(String(store.geofenceRadiusM));
    setError(null);
  }

  async function handleUpdateStore(e: React.FormEvent, storeId: string) {
    e.preventDefault();
    const trimmedName = editName.trim();
    const trimmedAddress = editAddress.trim();
    const trimmedGstin = editGstin.trim().toUpperCase();
    const parsedRadius = Number(editRadius);

    if (trimmedName.length < 2 || trimmedName.length > 150) {
      setError('Store name must be between 2 and 150 characters');
      return;
    }
    if (trimmedAddress.length < 5 || trimmedAddress.length > 500) {
      setError('Address must be between 5 and 500 characters');
      return;
    }
    if (trimmedGstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(trimmedGstin)) {
      setError('Invalid GSTIN format');
      return;
    }
    if (!Number.isInteger(parsedRadius) || parsedRadius < 30 || parsedRadius > 500) {
      setError('Geofence radius must be an integer between 30 and 500 meters');
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        name: trimmedName,
        addressLine: trimmedAddress,
        geofenceRadiusM: parsedRadius,
      };
      if (trimmedGstin) payload.gstin = trimmedGstin;

      const res = await http.request<{ store: StoreItem }>(`/api/v1/employer/stores/${storeId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setStores((prev) => prev.map((s) => (s.id === storeId ? res.store : s)));
      setEditingId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update store');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Stores &amp; Live QR</h1>
          <p className="text-sm text-slate-600">Register shops and rotate 30-second check-in QR</p>
        </div>
        <Button variant="secondary" onClick={loadStores} disabled={loading}>
          {loading ? 'Loading...' : 'Load Stores'}
        </Button>
      </header>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} />
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <form onSubmit={handleCreateStore} className="grid gap-4">
            <h2 className="text-lg font-bold text-slate-900">Register New Store</h2>
            <TextField
              id="store-name"
              label="Store Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="New Town Kirana Hub"
              required
            />
            <TextField
              id="store-hub"
              label="Hub Slug"
              value={hubSlug}
              onChange={(e) => setHubSlug(e.target.value)}
              placeholder="kolkata-sector-v"
              required
            />
            <TextField
              id="store-address"
              label="Address"
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="Action Area I, New Town, Kolkata"
              required
            />
            <TextField
              id="store-gstin"
              label="GSTIN (Optional)"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              placeholder="19ABCDE1234F1Z5"
            />
            <div className="grid grid-cols-3 gap-3">
              <TextField
                id="store-lat"
                label="Latitude"
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                required
              />
              <TextField
                id="store-lng"
                label="Longitude"
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                required
              />
              <TextField
                id="store-radius"
                label="Geofence (m)"
                type="number"
                value={geofenceRadiusM}
                onChange={(e) => setGeofenceRadiusM(e.target.value)}
                required
              />
            </div>
            <Button type="submit" disabled={loading}>
              Register Store
            </Button>
          </form>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">
              Live Check-In QR{activeQrStore ? ` — ${activeQrStore.name}` : ''}
            </h2>
            <Badge tone="neutral">
              <span className="tabular-nums">{secondsLeft}s</span>
            </Badge>
          </div>
          {qrCode && activeQrStore ? (
            <div className="grid gap-3">
              <div className="rounded-lg bg-slate-100 py-6 text-center font-mono text-4xl font-extrabold tracking-widest text-slate-900 tabular-nums">
                {qrCode}
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => handleFetchQr(activeQrStore)}>
                  Refresh QR
                </Button>
                <Button onClick={() => setFullscreenQr(true)}>Fullscreen Display</Button>
              </div>
            </div>
          ) : (
            <EmptyState
              title="No QR active"
              description="Select a store below to fetch its live 30-second TOTP check-in code."
            />
          )}
        </Card>
      </div>

      <section className="mt-8">
        {stores.length === 0 ? (
          <EmptyState
            title="No stores loaded"
            description="Click Load Stores or register a new store above."
          />
        ) : (
          <div className="grid gap-4">
            {stores.map((s) => (
              <Card key={s.id} className="grid gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-900">{s.name}</div>
                    <div className="text-xs text-slate-500">
                      {s.addressLine} • Geofence {s.geofenceRadiusM}m
                      {s.hubSlug ? ` • Hub ${s.hubSlug}` : ''}
                      {s.gstin ? ` • GSTIN ${s.gstin}` : ''}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => startEdit(s)}>
                      Edit
                    </Button>
                    <Button variant="secondary" onClick={() => handleFetchQr(s)}>
                      Show Live QR
                    </Button>
                  </div>
                </div>
                {editingId === s.id && (
                  <form
                    onSubmit={(e) => handleUpdateStore(e, s.id)}
                    className="grid gap-3 border-t border-slate-200 pt-4"
                  >
                    <div className="grid gap-3 md:grid-cols-2">
                      <TextField
                        id={`edit-name-${s.id}`}
                        label="Store Name"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        required
                      />
                      <TextField
                        id={`edit-address-${s.id}`}
                        label="Address"
                        value={editAddress}
                        onChange={(e) => setEditAddress(e.target.value)}
                        required
                      />
                      <TextField
                        id={`edit-gstin-${s.id}`}
                        label="GSTIN (Optional)"
                        value={editGstin}
                        onChange={(e) => setEditGstin(e.target.value)}
                      />
                      <TextField
                        id={`edit-radius-${s.id}`}
                        label="Geofence (m)"
                        type="number"
                        value={editRadius}
                        onChange={(e) => setEditRadius(e.target.value)}
                        required
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" disabled={loading}>
                        Save Changes
                      </Button>
                      <Button type="button" variant="secondary" onClick={() => setEditingId(null)}>
                        Cancel
                      </Button>
                    </div>
                  </form>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      {fullscreenQr && qrCode && activeQrStore && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen check-in QR"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950 p-6 text-white"
        >
          <div className="text-sm font-semibold uppercase tracking-widest text-slate-400">
            {activeQrStore.name}
          </div>
          <div className="mt-6 rounded-2xl bg-white px-10 py-8 font-mono text-6xl font-extrabold tracking-widest text-slate-950 tabular-nums sm:text-7xl">
            {qrCode}
          </div>
          <div className="mt-6 text-lg font-semibold text-emerald-400 tabular-nums">
            Rotates in {secondsLeft}s
          </div>
          <Button variant="secondary" className="mt-8" onClick={() => setFullscreenQr(false)}>
            Exit Fullscreen (Esc)
          </Button>
        </div>
      )}
    </main>
  );
}
