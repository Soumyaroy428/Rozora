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
  addressLine: string;
  geofenceRadiusM: number;
}

export default function EmployerStoresPage() {
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [qrCode, setQrCode] = useState<string | null>(null);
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

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? QR_TOTP_PERIOD_SECONDS : s - 1));
    }, 1000);
    return () => clearInterval(timer);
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

  async function handleFetchQr(storeId: string) {
    setError(null);
    try {
      const res = await http.request<{ totpCode: string }>(
        `/api/v1/employer/stores/${storeId}/qr-seed`,
      );
      setQrCode(res.totpCode);
      setSecondsLeft(QR_TOTP_PERIOD_SECONDS);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch QR seed');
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
            <h2 className="text-lg font-bold text-slate-900">Live Check-In QR</h2>
            <Badge tone="neutral">
              <span className="tabular-nums">{secondsLeft}s</span>
            </Badge>
          </div>
          {qrCode ? (
            <div className="rounded-lg bg-slate-100 py-6 text-center font-mono text-4xl font-extrabold tracking-widest text-slate-900 tabular-nums">
              {qrCode}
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
              <Card key={s.id} className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-900">{s.name}</div>
                  <div className="text-xs text-slate-500">
                    {s.addressLine} • Geofence {s.geofenceRadiusM}m
                  </div>
                </div>
                <Button variant="secondary" onClick={() => handleFetchQr(s.id)}>
                  Show Live QR
                </Button>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
