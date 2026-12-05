'use client';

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
    <main className="mx-auto max-w-5xl px-6 py-12">
      <header className="mb-12 flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <span className="text-xl font-extrabold tracking-tight text-slate-900">ROZORA</span>
          <Badge tone="success">Employer &amp; Shopkeeper Portal</Badge>
        </div>
        <span className="text-xs font-medium text-slate-500">API: {API_BASE}</span>
      </header>

      <div className="grid gap-10 md:grid-cols-2 md:items-center">
        <section>
          <h1 className="text-4xl font-extrabold tracking-tight text-slate-900">
            Hire verified shift workers in minutes.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Publish dark-store or retail shifts, lock wages safely in escrow, and verify check-ins
            with 30-second rotating QR codes and PostGIS geofencing.
          </p>
        </section>

        <Card>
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
              <Button type="submit" disabled={loading}>
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </Button>
            </form>
          )}

          {step === 'signed-in' && (
            <div className="grid gap-3">
              <Badge tone="success">Authenticated</Badge>
              <h2 className="text-lg font-bold text-slate-900">Welcome to Rozora Employer</h2>
              <p className="text-sm text-slate-600">
                Session active for <span className="font-mono font-semibold">{phone}</span>.
              </p>
            </div>
          )}
        </Card>
      </div>
    </main>
  );
}
