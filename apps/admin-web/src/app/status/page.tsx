import type { Metadata } from 'next';
import Link from 'next/link';
import { Badge, Card } from '../../components/ui/primitives';
import { ADMIN_API_BASE, ADMIN_API_BASE_SOURCE, ADMIN_API_BASE_VALID } from '../../lib/env';

export const metadata: Metadata = {
  title: 'System status · Rozora Admin Console',
};

const ADMIN_ROUTES = [
  {
    href: '/dashboard',
    label: 'Operations dashboard',
    description: 'Live platform health plus honest unavailable operational metrics (CP-86).',
  },
  {
    href: '/live',
    label: 'Live operations overview',
    description:
      'Polling freshness, reconnect and stale states for verified signals (CP-87). Active shifts remain unavailable.',
  },
  {
    href: '/map',
    label: 'City / Area Operations Map',
    description:
      'Gated map readiness: no provider or ADMIN location route exists, so no map is rendered (CP-88).',
  },
  {
    href: '/employers',
    label: 'Employer management',
    description:
      'Employer directory readiness; no ADMIN employer list endpoint exists, so no rows are shown (CP-89).',
  },
  {
    href: '/employers/00000000-0000-4000-8000-000000000000',
    label: 'Employer detail readiness',
    description:
      'Gated detail/action shell; no ADMIN employer detail, document, status-history, audit-read or decision route exists (CP-90/91).',
  },
  {
    href: '/workers',
    label: 'Worker management',
    description:
      'Worker directory readiness; no ADMIN worker list endpoint or masking DTO exists, so no rows are shown (CP-92).',
  },
  {
    href: '/workers/00000000-0000-4000-8000-000000000000',
    label: 'Worker profile readiness',
    description:
      'Gated worker profile/document evidence shell; no ADMIN worker detail, KYC document or review-evidence route exists (CP-93).',
  },
  {
    href: '/workers/00000000-0000-4000-8000-000000000000/review',
    label: 'Worker verification decisions',
    description:
      'Gated approve/reject/resubmit decision shell; no ADMIN decision route, reason catalogue or KYC audit entries exist (CP-94).',
  },
  {
    href: '/shifts',
    label: 'Shift management',
    description:
      'Shift directory readiness; no ADMIN shift list endpoint, status/date filter or pagination contract exists, so no rows are shown (CP-95).',
  },
  {
    href: '/shifts/00000000-0000-4000-8000-000000000000',
    label: 'Shift detail and lifecycle',
    description:
      'Gated shift lifecycle/audit/intervention shell; no ADMIN detail or intervention route exists (CP-96).',
  },
  {
    href: '/attendance',
    label: 'Attendance monitoring',
    description:
      'Attendance monitoring readiness; check-in/out and disputes are service-only with no ADMIN read or freshness contract, so no rows are shown (CP-97).',
  },
  {
    href: '/disputes/00000000-0000-4000-8000-000000000000',
    label: 'Dispute evidence review',
    description:
      'Gated dispute evidence/preservation/history shell; no dispute read or audit-read route exists (CP-98).',
  },
  {
    href: '/payments',
    label: 'Payment operations overview',
    description:
      'Payment operations readiness; no ADMIN payment read exists, so no records or provider references are shown (CP-99).',
  },
  {
    href: '/ledger',
    label: 'Wallet and ledger explorer',
    description:
      'Ledger explorer readiness; no ADMIN ledger read, filter or pagination contract exists, so no entries are shown and nothing is mutated (CP-100).',
  },
  {
    href: '/reconciliation',
    label: 'Reconciliation view',
    description:
      'Reconciliation readiness; no backend run/result route exists and drift audit is service-only, so no results are shown and balances are never altered (CP-101).',
  },
  {
    href: '/refunds',
    label: 'Refund and adjustment actions',
    description:
      'Refund/adjustment readiness; no ADMIN action route, confirmation/reason contract or money audit exists, so no execute controls are shown (CP-102).',
  },
  {
    href: '/risk',
    label: 'Fraud/risk review queue',
    description:
      'Risk queue readiness; the backend generates no flags, so no queue, scores or decisions are shown or invented (CP-103).',
  },
  {
    href: '/audit',
    label: 'Admin audit log',
    description:
      'Audit log readiness; no audit read route exists (GAP-02) and writers cover attendance only, so no entries are shown or mutated (CP-104).',
  },
  {
    href: '/notifications',
    label: 'Admin notifications',
    description:
      'Notifications readiness; the pipeline is unwired with no feed, read-state or deep links, so no bell, badge or inbox is shown (CP-105).',
  },
  {
    href: '/settings',
    label: 'Admin settings and configuration',
    description:
      'Settings readiness; no settings endpoint exists and secrets/runtime config must never be edited in the browser, so no values or forms are shown (CP-106).',
  },
  {
    href: '/admin-users',
    label: 'Admin user and role management',
    description:
      'Admin user/role readiness; roles are immutable via API, so no list or grant controls are shown and escalation guards are documented (CP-107).',
  },
  {
    href: '/',
    label: 'KYC review queue',
    description: 'Existing operations screen for pending worker and employer KYC.',
  },
  {
    href: '/disputes',
    label: 'Dispute resolution',
    description: 'Existing screen for resolving attendance disputes.',
  },
  {
    href: '/sign-in',
    label: 'Admin sign-in',
    description: 'OTP sign-in with server-confirmed ADMIN role and session refresh (CP-83).',
  },
  {
    href: '/permissions',
    label: 'Access matrix',
    description:
      'Per-action permission registry and role matrix with backend enforcement state (CP-84).',
  },
];

export default function AdminStatusPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="mb-8 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-extrabold text-slate-900">System Status</h1>
        <Badge tone="warning">Bootstrap · CP-82</Badge>
      </header>

      <p className="mb-8 max-w-3xl text-sm text-slate-600">
        Bootstrap diagnostics for the existing Rozora Admin Console. This page verifies the Next.js
        app router, public environment configuration and available routes. It intentionally shows no
        protected data. Admin OTP sign-in, server-role verification and session refresh are
        implemented in CP-83; the per-action permission registry, role matrix and 403 handling are
        implemented in CP-84.
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="text-sm font-bold text-slate-900">Application</h2>
          <dl className="mt-3 grid gap-2 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Framework</dt>
              <dd className="font-semibold text-slate-900">Next.js App Router</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Dev / start port</dt>
              <dd className="font-semibold text-slate-900">3001</dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Node environment</dt>
              <dd className="font-semibold text-slate-900">{process.env.NODE_ENV ?? 'unknown'}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <h2 className="text-sm font-bold text-slate-900">API environment</h2>
          <dl className="mt-3 grid gap-2 text-sm">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">NEXT_PUBLIC_API_URL</dt>
              <dd className="max-w-[16rem] break-all text-right font-mono text-xs font-semibold text-slate-900">
                {ADMIN_API_BASE}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">Source</dt>
              <dd>
                <Badge tone={ADMIN_API_BASE_SOURCE === 'environment' ? 'success' : 'neutral'}>
                  {ADMIN_API_BASE_SOURCE === 'environment'
                    ? 'Environment'
                    : 'Local default (localhost:4000)'}
                </Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-slate-500">URL format</dt>
              <dd>
                <Badge tone={ADMIN_API_BASE_VALID ? 'success' : 'danger'}>
                  {ADMIN_API_BASE_VALID ? 'Valid http(s) URL' : 'Invalid — check configuration'}
                </Badge>
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-slate-500">
            Configure this variable in Vercel project settings and locally via{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5">.env.local</code>. Only public values
            belong in <code className="rounded bg-slate-100 px-1 py-0.5">NEXT_PUBLIC_*</code>.
          </p>
        </Card>
      </div>

      <section className="mt-8">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Verified routes</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {ADMIN_ROUTES.map((route) => (
            <Link
              key={route.href}
              href={route.href}
              className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <div className="font-semibold text-teal-800">{route.label}</div>
              <div className="mt-1 text-xs text-slate-600">{route.description}</div>
              <div className="mt-2 font-mono text-xs text-slate-400">{route.href}</div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
