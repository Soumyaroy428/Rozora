'use client';

import { useState } from 'react';
import { HttpClient } from '@rozora/api-client';
import { phoneSchema } from '@rozora/validation';
import { Button, TextField } from '../components/ui/form-controls';
import { Badge, Card, EmptyState, ErrorBanner } from '../components/ui/primitives';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface PendingKycItem {
  userId: string;
  phone: string;
  kycStatus: string;
}

export default function AdminConsolePage() {
  const [phone, setPhone] = useState('+91');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp' | 'authed'>('phone');
  const [queue, setQueue] = useState<PendingKycItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = phoneSchema.safeParse(phone.trim());
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid phone number');
      return;
    }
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
    setLoading(true);
    try {
      const res = await http.request<{ accessToken: string }>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), otp: otp.trim() }),
      });
      http.setToken(res.accessToken);
      setStep('authed');
      await loadPendingKyc();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  }

  async function loadPendingKyc() {
    setError(null);
    setLoading(true);
    try {
      const res = await http.request<{ items: PendingKycItem[] }>('/api/v1/admin/kyc/pending');
      setQueue(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load pending KYC');
    } finally {
      setLoading(false);
    }
  }

  async function handleReview(userId: string, decision: 'VERIFIED' | 'REJECTED') {
    setError(null);
    try {
      await http.request(`/api/v1/admin/kyc/${userId}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision }),
      });
      setQueue((prev) => prev.filter((item) => item.userId !== userId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to review KYC');
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <span className="text-xl font-extrabold tracking-tight text-slate-900">ROZORA ADMIN</span>
          <Badge tone="warning">Operations Console</Badge>
        </div>
        {step === 'authed' && (
          <Button variant="secondary" onClick={loadPendingKyc} disabled={loading}>
            Refresh Queue
          </Button>
        )}
      </header>

      {error && (
        <div className="mb-6">
          <ErrorBanner message={error} />
        </div>
      )}

      {step !== 'authed' ? (
        <Card className="mx-auto max-w-md">
          {step === 'phone' ? (
            <form onSubmit={handleRequestOtp} className="grid gap-4">
              <h1 className="text-lg font-bold text-slate-900">Admin Sign In</h1>
              <TextField
                id="admin-phone"
                label="Admin Mobile (+91)"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              <Button type="submit" disabled={loading}>
                {loading ? 'Sending...' : 'Send OTP'}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="grid gap-4">
              <h1 className="text-lg font-bold text-slate-900">Verify Admin OTP</h1>
              <TextField
                id="admin-otp"
                label="6-Digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
              />
              <Button type="submit" disabled={loading}>
                {loading ? 'Verifying...' : 'Sign In'}
              </Button>
            </form>
          )}
        </Card>
      ) : queue.length === 0 ? (
        <EmptyState
          title="No pending KYC submissions"
          description="All worker and employer KYC submissions have been reviewed."
        />
      ) : (
        <div className="grid gap-4">
          {queue.map((item) => (
            <Card key={item.userId} className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-slate-900">{item.phone}</div>
                <div className="text-xs text-slate-500">User ID: {item.userId}</div>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => handleReview(item.userId, 'VERIFIED')}>Approve</Button>
                <Button variant="danger" onClick={() => handleReview(item.userId, 'REJECTED')}>
                  Reject
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
