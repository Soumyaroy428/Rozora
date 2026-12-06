'use client';

import Link from 'next/link';
import { useState } from 'react';
import { HttpClient } from '@rozora/api-client';
import { phoneSchema } from '@rozora/validation';
import { Button, TextField } from '../components/ui/form-controls';
import { Badge, Card, ErrorBanner } from '../components/ui/primitives';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function EmployerLandingPage() {
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp' | 'signed-in'>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = phoneSchema.safeParse(phone.trim());
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? 'Invalid phone number');
      return;
    }
    setFieldError(undefined);
    setLoading(true);
    try {
      await http.request('/api/v1/auth/otp/request', {
        method: 'POST',
        body: JSON.stringify({ phone: parsed.data }),
      });
      setStep('otp');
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
      setFieldError('Enter the 6-digit OTP');
      return;
    }
    setFieldError(undefined);
    setLoading(true);
    try {
      const res = await http.request<{ accessToken: string }>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), otp: otp.trim() }),
      });
      http.setToken(res.accessToken);
      setStep('signed-in');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12">
      <div className="grid gap-12 md:grid-cols-12 md:items-center">
        <section className="md:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
            Employer &amp; Shopkeeper Portal
          </div>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            Hire verified shift workers in minutes.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600">
            Publish dark-store or retail shifts, lock wages safely in escrow, and verify check-ins
            with 30-second rotating QR codes and PostGIS geofencing.
          </p>
          <dl className="mt-8 grid gap-4 border-t border-slate-200 pt-6 sm:grid-cols-3">
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-teal-700">
                Escrow Lock
              </dt>
              <dd className="mt-1 text-sm text-slate-600">
                Transparent wage + platform fee pre-funded before shifts go live.
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-amber-700">
                30s TOTP QR
              </dt>
              <dd className="mt-1 text-sm text-slate-600">
                Rotating counter QR codes prevent proxy check-ins.
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-wider text-sky-700">
                PostGIS Geofence
              </dt>
              <dd className="mt-1 text-sm text-slate-600">
                Configurable 30m–500m store boundary checks at arrival.
              </dd>
            </div>
          </dl>
        </section>

        <Card className="md:col-span-5">
          {step === 'phone' && (
            <form onSubmit={handleRequestOtp} className="grid gap-4">
              <h2 className="text-lg font-bold text-slate-900">Sign in with Phone OTP</h2>
              {error && <ErrorBanner message={error} />}
              <TextField
                id="employer-phone"
                label="Mobile Number (+91)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919830011223"
                error={fieldError}
              />
              <Button type="submit" disabled={loading}>
                {loading ? 'Sending OTP...' : 'Send OTP'}
              </Button>
            </form>
          )}

          {step === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="grid gap-4">
              <h2 className="text-lg font-bold text-slate-900">Verify OTP</h2>
              {error && <ErrorBanner message={error} />}
              <TextField
                id="employer-otp"
                label="6-Digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                error={fieldError}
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
                    setStep('phone');
                    setOtp('');
                    setError(null);
                  }}
                >
                  Change Number
                </Button>
              </div>
            </form>
          )}

          {step === 'signed-in' && (
            <div className="grid gap-4">
              <Badge tone="success">Authenticated</Badge>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Welcome to Rozora Employer</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Session active for <span className="font-mono font-semibold">{phone}</span>.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href="/dashboard"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  Go to Dashboard
                </Link>
                <Link
                  href="/stores"
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50"
                >
                  Stores &amp; QR
                </Link>
              </div>
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
