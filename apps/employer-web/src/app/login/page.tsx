'use client';

import Link from 'next/link';
import { useState } from 'react';
import { HttpClient } from '@rozora/api-client';
import { phoneSchema } from '@rozora/validation';
import { Button, TextField } from '../../components/ui/form-controls';
import { Badge, Card, ErrorBanner } from '../../components/ui/primitives';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

export default function EmployerLoginPage() {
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
    <main className="mx-auto max-w-md px-6 py-12">
      <Card>
        {step === 'phone' && (
          <form onSubmit={handleRequestOtp} className="grid gap-4">
            <h1 className="text-xl font-bold text-slate-900">Employer Sign In</h1>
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
            <p className="text-xs text-slate-500">
              New to Rozora?{' '}
              <Link href="/onboarding" className="font-semibold text-teal-700 hover:underline">
                Start Employer Onboarding →
              </Link>
            </p>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="grid gap-4">
            <h1 className="text-xl font-bold text-slate-900">Verify OTP</h1>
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
              <h1 className="text-xl font-bold text-slate-900">Session Active</h1>
              <p className="mt-1 text-sm text-slate-600">
                Signed in as <span className="font-mono font-semibold">{phone}</span>.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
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
    </main>
  );
}
