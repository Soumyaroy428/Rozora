'use client';

import { ApiClientError } from '@rozora/api-client';
import { emailSchema, phoneSchema } from '@rozora/validation';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdminAuth } from '../../components/admin-auth-provider';
import { Button, TextField } from '../../components/ui/form-controls';
import { Badge, Card, ErrorBanner } from '../../components/ui/primitives';
import {
  AdminAccessDeniedError,
  requestAdminEmailOtp,
  requestAdminOtp,
  signInAdmin,
} from '../../lib/admin-auth';

function describeAuthError(err: unknown, fallback: string): string {
  if (err instanceof AdminAccessDeniedError) {
    return 'This account is not an authorized admin account. Admin access is provisioned by Rozora and cannot be self-registered.';
  }
  if (err instanceof ApiClientError) {
    if (err.code === 'RATE_LIMITED') return err.message;
    if (err.code === 'OTP_EXPIRED_OR_INVALID')
      return 'That OTP expired or was never requested. Resend a new code.';
    if (err.code === 'OTP_INVALID')
      return 'That OTP is incorrect. Check the latest code and try again.';
    if (err.code === 'OTP_MAX_ATTEMPTS_EXCEEDED') return err.message;
    if (err.status === 403) return 'This account does not have permission for the admin console.';
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export function AdminSignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status, user, adoptSession, signOut } = useAdminAuth();

  const [channel, setChannel] = useState<'phone' | 'email'>('phone');
  const [phone, setPhone] = useState('+91');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (searchParams.get('reason') === 'expired') {
      setNotice('Your admin session expired. Sign in again to continue.');
    }
  }, [searchParams]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  async function handleSendOtp(e?: React.FormEvent) {
    e?.preventDefault();
    const schema = channel === 'phone' ? phoneSchema : emailSchema;
    const raw = (channel === 'phone' ? phone : email).trim();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      setFieldError(
        parsed.error.issues[0]?.message ??
          (channel === 'phone' ? 'Enter a valid +91 phone number' : 'Enter a valid email address'),
      );
      return;
    }

    setFieldError(undefined);
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      const res =
        channel === 'phone'
          ? await requestAdminOtp(parsed.data)
          : await requestAdminEmailOtp(parsed.data);
      setStep('otp');
      setCooldown(res.retryAfterSeconds > 0 ? res.retryAfterSeconds : 30);
    } catch (err) {
      setError(describeAuthError(err, 'Failed to send the admin OTP.'));
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (otp.trim().length !== 6) {
      setFieldError('Enter the 6-digit OTP');
      return;
    }

    setFieldError(undefined);
    setError(null);
    setLoading(true);
    try {
      const destination =
        channel === 'phone' ? { phone: phone.trim() } : { email: email.trim().toLowerCase() };
      const result = await signInAdmin(destination, otp.trim());
      adoptSession(result.session);
      router.replace('/');
    } catch (err) {
      setError(describeAuthError(err, 'Admin sign-in failed.'));
      if (err instanceof AdminAccessDeniedError) {
        setOtp('');
        setStep('phone');
      }
    } finally {
      setLoading(false);
    }
  }

  if (status === 'authenticated' && user) {
    return (
      <main className="mx-auto max-w-md px-6 py-12">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/status" className="text-sm font-semibold text-teal-700 hover:underline">
            ← System status
          </Link>
          <Badge tone="success">Admin session</Badge>
        </div>
        <Card>
          <h1 className="text-lg font-bold text-slate-900">Already signed in</h1>
          <p className="mt-2 text-sm text-slate-600">
            Signed in as {user.fullName ?? user.phone} with the server-confirmed ADMIN role.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2"
            >
              Go to console
            </Link>
            <Button variant="secondary" onClick={() => void signOut()} disabled={loading}>
              Sign out
            </Button>
          </div>
        </Card>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/status" className="text-sm font-semibold text-teal-700 hover:underline">
          ← System status
        </Link>
        <Badge tone="warning">Admin only</Badge>
      </div>

      <header className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900">Rozora Admin Sign In</h1>
        <p className="mt-1 text-sm text-slate-600">
          OTP access for pre-provisioned operations accounts. The server confirms the ADMIN role
          before any admin session is stored.
        </p>
      </header>

      {notice && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="mb-4">
          <ErrorBanner message={error} />
        </div>
      )}

      <Card>
        {step === 'phone' ? (
          <form onSubmit={handleSendOtp} className="grid gap-4">
            <div className="flex gap-2" role="tablist" aria-label="Sign-in method">
              <Button
                type="button"
                variant={channel === 'phone' ? 'primary' : 'secondary'}
                onClick={() => {
                  setChannel('phone');
                  setFieldError(undefined);
                }}
                disabled={loading}
              >
                Mobile OTP
              </Button>
              <Button
                type="button"
                variant={channel === 'email' ? 'primary' : 'secondary'}
                onClick={() => {
                  setChannel('email');
                  setFieldError(undefined);
                }}
                disabled={loading}
              >
                Email OTP
              </Button>
            </div>
            {channel === 'phone' ? (
              <TextField
                id="admin-phone"
                label="Admin mobile (+91)"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+919000000000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                error={fieldError}
              />
            ) : (
              <TextField
                id="admin-email"
                label="Admin email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="ops@rozora.example"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={fieldError}
              />
            )}
            <Button type="submit" disabled={loading}>
              {loading ? 'Sending OTP…' : 'Send OTP'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="grid gap-4">
            <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
              OTP sent to{' '}
              <span className="font-semibold text-slate-900">
                {channel === 'phone' ? phone.trim() : email.trim()}
              </span>
              . It expires in 5 minutes.
            </div>
            <TextField
              id="admin-otp"
              label="6-digit OTP"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              error={fieldError}
            />
            <Button type="submit" disabled={loading}>
              {loading ? 'Verifying…' : 'Verify & Sign In'}
            </Button>
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => void handleSendOtp()}
                disabled={loading || cooldown > 0}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend OTP'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setStep('phone');
                  setOtp('');
                  setError(null);
                  setFieldError(undefined);
                  setCooldown(0);
                }}
                disabled={loading}
              >
                {channel === 'phone' ? 'Change number' : 'Change email'}
              </Button>
            </div>
          </form>
        )}
      </Card>

      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
        <p className="font-semibold text-slate-900">How admin access works</p>
        <p className="mt-1">
          The public OTP API rejects the ADMIN role and does not allow admin self-registration.
          Rozora provisions admin users directly; this console accepts an OTP only when the
          server-confirmed account role is ADMIN and the ADMIN-only API check succeeds.
        </p>
      </div>
    </main>
  );
}
