'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { DEFAULT_GEOFENCE_RADIUS_M } from '@rozora/constants';
import { emailSchema, phoneSchema } from '@rozora/validation';
import { Button, TextField } from '../../components/ui/form-controls';
import { Badge, Card, ErrorBanner, SuccessBanner } from '../../components/ui/primitives';
import {
  apiRequest,
  clearSession,
  getSession,
  saveSession,
  type EmployerSession,
} from '../../lib/api';

export default function EmployerOnboardingPage() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [otpSent, setOtpSent] = useState(false);
  const [channel, setChannel] = useState<'phone' | 'email'>('phone');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+91');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');

  const [storeName, setStoreName] = useState('');
  const [hubSlug, setHubSlug] = useState('kolkata-sector-v');
  const [addressLine, setAddressLine] = useState('');
  const [gstin, setGstin] = useState('');
  const [lat, setLat] = useState('22.5726');
  const [lng, setLng] = useState('88.432');
  const [geofenceRadiusM, setGeofenceRadiusM] = useState(String(DEFAULT_GEOFENCE_RADIUS_M));

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const existing = getSession();
    if (existing) {
      setStep(2);
      setStatusMsg('Account verified. Now register your first store.');
    }
  }, []);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const schema = channel === 'phone' ? phoneSchema : emailSchema;
    const raw = (channel === 'phone' ? phone : email).trim();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          (channel === 'phone' ? 'Invalid phone number' : 'Invalid email address'),
      );
      return;
    }
    setLoading(true);
    try {
      await apiRequest('/api/v1/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify(
          channel === 'phone'
            ? { phone: parsed.data, role: 'EMPLOYER' }
            : { email: parsed.data, role: 'EMPLOYER' },
        ),
      });
      setOtpSent(true);
      setStatusMsg(
        channel === 'phone' ? 'OTP sent to your mobile number.' : 'OTP sent to your email address.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit OTP');
      return;
    }
    setLoading(true);
    try {
      const destination =
        channel === 'phone' ? { phone: phone.trim() } : { email: email.trim().toLowerCase() };
      const res = await apiRequest<EmployerSession>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ ...destination, otp: otp.trim() }),
      });
      // D12 fix: reject non-EMPLOYER sessions client-side too.
      if (res.user?.role && res.user.role !== 'EMPLOYER') {
        clearSession();
        setError(
          'This account is not an employer account. Please sign in with an employer account.',
        );
        return;
      }
      saveSession(res);
      if (fullName.trim().length >= 2) {
        try {
          const profile = await apiRequest<{ user: EmployerSession['user'] }>('/api/v1/me', {
            method: 'PATCH',
            body: JSON.stringify({ fullName: fullName.trim() }),
          });
          if (profile.user) {
            saveSession({ ...res, user: profile.user });
          }
        } catch {
          // Non-fatal if profile name save fails
        }
      }
      setStatusMsg('Account verified. Now register your first store.');
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateStore(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedName = storeName.trim();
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

      await apiRequest('/api/v1/employer/stores', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setStatusMsg('Store registered! Your Employer Dashboard is ready.');
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create store');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <div className="mb-8">
        <div className="mb-5 flex items-center justify-between">
          <Link href="/" className="inline-flex items-center">
            <img
              src="/logo.png"
              alt="Rozora — Find Work Near You"
              className="h-10 w-auto object-contain"
            />
          </Link>
          <Badge tone="neutral">Employer Setup</Badge>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={step >= 1 ? 'success' : 'neutral'}>1. Account</Badge>
          <span className="text-slate-300">→</span>
          <Badge tone={step >= 2 ? 'success' : 'neutral'}>2. Store Setup</Badge>
          <span className="text-slate-300">→</span>
          <Badge tone={step >= 3 ? 'success' : 'neutral'}>3. Dashboard</Badge>
        </div>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-900">
          Employer Onboarding
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Complete these quick steps to start publishing verified shifts.
        </p>
      </div>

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

      {step === 1 && (
        <Card>
          {!otpSent ? (
            <form onSubmit={handleRequestOtp} className="grid gap-4">
              <h2 className="text-lg font-bold text-slate-900">
                Step 1: Register or Sign In with {channel === 'phone' ? 'Phone' : 'Email'}
              </h2>
              <TextField
                id="onboard-full-name"
                label="Owner or Business Name (Optional)"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rajesh Store Pvt Ltd"
              />
              <div className="flex gap-2" role="tablist" aria-label="Sign-in method">
                <Button
                  type="button"
                  variant={channel === 'phone' ? 'primary' : 'secondary'}
                  onClick={() => setChannel('phone')}
                >
                  Mobile OTP
                </Button>
                <Button
                  type="button"
                  variant={channel === 'email' ? 'primary' : 'secondary'}
                  onClick={() => setChannel('email')}
                >
                  Email OTP
                </Button>
              </div>
              {channel === 'phone' ? (
                <TextField
                  id="onboard-phone"
                  label="Mobile Number (+91)"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+919830011223"
                  required
                />
              ) : (
                <TextField
                  id="onboard-email"
                  label="Email Address"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@store.example"
                  required
                />
              )}
              <Button type="submit" disabled={loading}>
                {loading ? 'Sending OTP...' : 'Send OTP'}
              </Button>
              <p className="text-xs text-slate-500">
                Already registered?{' '}
                <Link href="/login" className="font-semibold text-teal-700 hover:underline">
                  Sign in directly
                </Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="grid gap-4">
              <h2 className="text-lg font-bold text-slate-900">Verify 6-Digit OTP</h2>
              <TextField
                id="onboard-otp"
                label="OTP Code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                required
              />
              <div className="flex gap-2">
                <Button type="submit" disabled={loading} className="flex-1">
                  {loading ? 'Verifying...' : 'Verify & Continue'}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={loading}
                  onClick={() => {
                    setOtpSent(false);
                    setOtp('');
                    setError(null);
                  }}
                >
                  {channel === 'phone' ? 'Change Number' : 'Change Email'}
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}

      {step === 2 && (
        <Card>
          <form onSubmit={handleCreateStore} className="grid gap-4">
            <h2 className="text-lg font-bold text-slate-900">
              Step 2: Register Your First Store / Outlet
            </h2>
            <TextField
              id="onboard-store-name"
              label="Store Name"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="New Town Kirana Hub"
              required
            />
            <TextField
              id="onboard-hub"
              label="Hub Slug"
              value={hubSlug}
              onChange={(e) => setHubSlug(e.target.value)}
              placeholder="kolkata-sector-v"
              required
            />
            <TextField
              id="onboard-address"
              label="Address"
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="Action Area I, New Town, Kolkata"
              required
            />
            <TextField
              id="onboard-gstin"
              label="GSTIN (Optional)"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              placeholder="19ABCDE1234F1Z5"
            />
            <div className="grid grid-cols-3 gap-3">
              <TextField
                id="onboard-lat"
                label="Latitude"
                type="number"
                step="any"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                required
              />
              <TextField
                id="onboard-lng"
                label="Longitude"
                type="number"
                step="any"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
                required
              />
              <TextField
                id="onboard-radius"
                label="Geofence (m)"
                type="number"
                value={geofenceRadiusM}
                onChange={(e) => setGeofenceRadiusM(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={loading} className="flex-1">
                {loading ? 'Saving Store...' : 'Save Store & Continue'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={loading}
                onClick={() => setStep(3)}
              >
                Skip for Now
              </Button>
            </div>
          </form>
        </Card>
      )}

      {step === 3 && (
        <Card className="grid gap-4">
          <Badge tone="success">Onboarding Complete</Badge>
          <h2 className="text-xl font-bold text-slate-900">You&apos;re ready to hire!</h2>
          <p className="text-sm text-slate-600">
            Your account is active. Head to the Employer Dashboard to fund your wallet and publish
            your first shift.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/dashboard"
              className="rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
            >
              Open Employer Dashboard
            </Link>
            <Link
              href="/wallet"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-50"
            >
              Top Up Wallet
            </Link>
          </div>
        </Card>
      )}
    </main>
  );
}
