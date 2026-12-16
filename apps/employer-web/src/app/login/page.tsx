'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { emailSchema, phoneSchema } from '@rozora/validation';
import { Button, TextField } from '../../components/ui/form-controls';
import { Badge, Card, ErrorBanner } from '../../components/ui/primitives';
import {
  apiRequest,
  clearSession,
  getSession,
  saveSession,
  type EmployerSession,
} from '../../lib/api';

type AuthMode = 'signin' | 'register';
type Channel = 'phone' | 'email';

function EmployerLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode: AuthMode = searchParams.get('mode') === 'register' ? 'register' : 'signin';

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [channel, setChannel] = useState<Channel>('phone');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+91');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [existingSession, setExistingSession] = useState<EmployerSession | null>(null);

  useEffect(() => {
    setMode(searchParams.get('mode') === 'register' ? 'register' : 'signin');
  }, [searchParams]);

  useEffect(() => {
    setExistingSession(getSession());
  }, []);

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'register' && fullName.trim().length < 2) {
      setFieldError('Enter your name or business name (at least 2 characters)');
      return;
    }

    const schema = channel === 'phone' ? phoneSchema : emailSchema;
    const raw = (channel === 'phone' ? phone : email).trim();
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      setFieldError(
        parsed.error.issues[0]?.message ??
          (channel === 'phone' ? 'Invalid phone number' : 'Invalid email address'),
      );
      return;
    }

    setFieldError(undefined);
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
      const destination =
        channel === 'phone' ? { phone: phone.trim() } : { email: email.trim().toLowerCase() };
      const res = await apiRequest<EmployerSession>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ ...destination, otp: otp.trim() }),
      });

      // D12 fix (CP-109/CP-125): never enter the employer shell on a
      // non-EMPLOYER session. Server-confirmed role wins; otherwise clear
      // anything stored and refuse with a clear message.
      if (res.user?.role && res.user.role !== 'EMPLOYER') {
        clearSession();
        setError(
          'This account is not an employer account. Sign in with the mobile number or email registered as an employer.',
        );
        setOtp('');
        setStep('phone');
        return;
      }
      saveSession(res);

      if (mode === 'register' && fullName.trim().length >= 2) {
        try {
          const profile = await apiRequest<{ user: EmployerSession['user'] }>('/api/v1/me', {
            method: 'PATCH',
            body: JSON.stringify({ fullName: fullName.trim() }),
          });
          if (profile.user) {
            saveSession({ ...res, user: profile.user });
          }
        } catch {
          // Keep verified session even if optional profile name save fails
        }
        router.push('/onboarding');
        return;
      }

      router.push('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-6 py-12">
      <div className="mb-6 flex items-center justify-between">
        <Link href="/" className="text-sm font-semibold text-teal-700 hover:underline">
          ← Back to Rozora
        </Link>
        <Badge tone="neutral">Employer Portal</Badge>
      </div>

      <div className="mb-6 flex justify-center">
        <Link href="/">
          <img
            src="/logo.png"
            alt="Rozora — Find Work Near You"
            className="h-12 w-auto object-contain"
          />
        </Link>
      </div>

      {existingSession && (
        <div className="mb-6 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
          <p className="font-semibold">
            Already signed in as{' '}
            {existingSession.user?.fullName ?? existingSession.user?.phone ?? 'Employer'}
          </p>
          <div className="mt-2 flex gap-3">
            <Link href="/dashboard" className="font-semibold text-teal-800 underline">
              Go to Dashboard →
            </Link>
          </div>
        </div>
      )}

      <Card>
        <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setStep('phone');
              setError(null);
              setFieldError(undefined);
            }}
            className={`cursor-pointer rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
              mode === 'signin'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setStep('phone');
              setError(null);
              setFieldError(undefined);
            }}
            className={`cursor-pointer rounded-md px-3 py-2 text-sm font-semibold transition-colors ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            New Registration
          </button>
        </div>

        {step === 'phone' && (
          <form onSubmit={handleRequestOtp} className="grid gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {mode === 'register' ? 'Create Employer Account' : 'Employer Sign In'}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                {mode === 'register'
                  ? 'Register with your mobile or email to set up your store and start hiring.'
                  : 'Enter your registered mobile number or email to access your dashboard.'}
              </p>
            </div>

            {error && <ErrorBanner message={error} />}

            {mode === 'register' && (
              <TextField
                id="employer-full-name"
                label="Owner or Business Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Rajesh Store Pvt Ltd"
                required
              />
            )}

            <div className="flex gap-2" role="tablist" aria-label="Sign-in method">
              <Button
                type="button"
                variant={channel === 'phone' ? 'primary' : 'secondary'}
                onClick={() => {
                  setChannel('phone');
                  setFieldError(undefined);
                }}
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
              >
                Email OTP
              </Button>
            </div>

            {channel === 'phone' ? (
              <TextField
                id="employer-phone"
                label="Mobile Number (+91)"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+919830011223"
                error={fieldError}
                required
              />
            ) : (
              <TextField
                id="employer-email"
                label="Email Address"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@store.example"
                error={fieldError}
                required
              />
            )}

            <Button type="submit" disabled={loading}>
              {loading
                ? 'Sending OTP...'
                : mode === 'register'
                  ? 'Send OTP & Continue'
                  : 'Send OTP'}
            </Button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="grid gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">Verify 6-Digit OTP</h1>
              <p className="mt-1 text-xs text-slate-500">
                Sent to{' '}
                <span className="font-mono font-semibold text-slate-700">
                  {channel === 'phone' ? phone : email}
                </span>
              </p>
            </div>
            {error && <ErrorBanner message={error} />}
            <TextField
              id="employer-otp"
              label="6-Digit OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="123456"
              error={fieldError}
              required
            />
            <div className="flex gap-2">
              <Button type="submit" disabled={loading} className="flex-1">
                {loading
                  ? 'Verifying...'
                  : mode === 'register'
                    ? 'Verify & Set Up Store'
                    : 'Verify & Open Dashboard'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={loading}
                onClick={() => {
                  setStep('phone');
                  setOtp('');
                  setError(null);
                  setFieldError(undefined);
                }}
              >
                {channel === 'phone' ? 'Change Number' : 'Change Email'}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </main>
  );
}

export default function EmployerLoginPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-6 py-12">
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </main>
      }
    >
      <EmployerLoginContent />
    </Suspense>
  );
}
