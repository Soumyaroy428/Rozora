'use client';

import { useState } from 'react';
import { DownloadDialog, type MobilePlatform } from './download-dialog';
import { Footer } from './footer';
import { AndroidIcon, AppleIcon, Header } from './header';

const EMPLOYER_URL =
  process.env.NEXT_PUBLIC_EMPLOYER_URL ?? 'https://employer-web-alpha.vercel.app';

const HOW_IT_WORKS = [
  {
    num: '01',
    title: 'Download Mobile App',
    desc: 'Install Rozora Worker on Android or iOS and verify your phone number via OTP.',
    tone: 'bg-rw-lavender',
    numColor: 'text-rw-indigo',
    icon: (
      <svg
        className="h-6 w-6 text-rw-indigo"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <rect x="6" y="2" width="12" height="20" rx="2.5" />
        <path strokeLinecap="round" d="M10 18h4" />
      </svg>
    ),
  },
  {
    num: '02',
    title: 'Verify Profile & KYC',
    desc: 'Complete Aadhaar/PAN verification and link your UPI ID directly in the mobile app.',
    tone: 'bg-rw-peach',
    numColor: 'text-rw-amber',
    icon: (
      <svg
        className="h-6 w-6 text-rw-amber"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path strokeLinecap="round" d="M7 9h6M7 13h4" />
        <circle cx="16.5" cy="11.5" r="2" />
      </svg>
    ),
  },
  {
    num: '03',
    title: 'Find Shifts Near You',
    desc: 'Discover nearby retail, dark-store, and local shifts matching your free hours.',
    tone: 'bg-rw-peach',
    numColor: 'text-rw-amber',
    icon: (
      <svg
        className="h-6 w-6 text-rw-amber"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="7" />
        <path strokeLinecap="round" d="M20 20l-3.5-3.5" />
      </svg>
    ),
  },
  {
    num: '04',
    title: 'Work & Earn via UPI',
    desc: 'Check in via store QR + GPS on arrival and receive escrow-backed UPI payouts.',
    tone: 'bg-rw-lavender',
    numColor: 'text-rw-indigo',
    icon: (
      <svg
        className="h-6 w-6 text-rw-indigo"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path strokeLinecap="round" d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2" />
      </svg>
    ),
  },
] as const;

const WORKER_BENEFITS = [
  'Flexible Working Hours',
  'Work Around Your Studies & Schedule',
  'Transparent Hourly Wages Locked in Escrow',
  'Browse Nearby Shifts in Mobile App',
  'Track Attendance & UPI Payouts in One Place',
];

const EMPLOYER_BENEFITS = [
  'Post Shift Opportunities in Minutes',
  'Find KYC-Verified Candidates Nearby',
  'Monitor Live Check-Ins with 30s Rotating QR',
  'Verify Store Arrival via PostGIS Geofencing',
  'Automate Attendance & Wage Release',
];

const MATCHING_PILLARS = [
  {
    title: 'Flexible Timing',
    tone: 'bg-rw-lavender',
    iconColor: 'text-rw-indigo',
    icon: (
      <svg
        className="h-6 w-6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" d="M12 7v5l3 2" />
      </svg>
    ),
  },
  {
    title: 'Smart Scheduling',
    tone: 'bg-rw-lavender',
    iconColor: 'text-rw-indigo',
    icon: (
      <svg
        className="h-6 w-6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="17" rx="2" />
        <path strokeLinecap="round" d="M8 2v4M16 2v4M3 10h18" />
      </svg>
    ),
  },
  {
    title: 'Easy Connection',
    tone: 'bg-rw-lavender',
    iconColor: 'text-rw-indigo',
    icon: (
      <svg
        className="h-6 w-6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <circle cx="9" cy="8" r="3" />
        <circle cx="16" cy="9" r="2.5" />
        <path strokeLinecap="round" d="M4 19c0-2.8 2.2-5 5-5s5 2.2 5 5M15 14c2.2 0 4 1.8 4 4" />
      </svg>
    ),
  },
  {
    title: 'Multiple Opportunities',
    tone: 'bg-rw-lavender',
    iconColor: 'text-rw-indigo',
    icon: (
      <svg
        className="h-6 w-6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 3l2.6 5.4L20.5 9l-4.2 4.1 1 5.9L12 16.2 6.7 19l1-5.9L3.5 9l5.9-.6L12 3z"
        />
      </svg>
    ),
  },
  {
    title: 'Mobile-First Worker Platform',
    tone: 'bg-rw-lavender',
    iconColor: 'text-rw-indigo',
    icon: (
      <svg
        className="h-6 w-6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 20s-7-4.5-7-9.5A4.5 4.5 0 019.5 6C11 6 12 7 12 7s1-1 2.5-1A4.5 4.5 0 0119 10.5C19 15.5 12 20 12 20z"
        />
      </svg>
    ),
  },
] as const;

export function WorkerLanding() {
  const [downloadPlatform, setDownloadPlatform] = useState<MobilePlatform | null>(null);

  return (
    <div className="flex min-h-screen flex-col bg-rw-bg text-rw-ink">
      <a
        href="#main-heading"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-rw-indigo focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      <Header onOpenDownload={setDownloadPlatform} />

      <main className="flex-1">
        {/* 1. Hero Section */}
        <section id="home" className="mx-auto max-w-6xl px-6 pb-16 pt-12 sm:pt-16 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full bg-rw-lavender px-3.5 py-1 text-xs font-semibold text-rw-indigo">
                Worker Panel — Mobile App Only (Android &amp; iOS)
              </span>
              <h1
                id="main-heading"
                tabIndex={-1}
                className="mt-4 font-heading text-4xl font-extrabold leading-tight text-rw-indigo sm:text-5xl"
              >
                Find Work That Fits Your Time
              </h1>
              <p className="mt-2 font-heading text-xl font-bold text-rw-coral sm:text-2xl">
                Your Skills. Your Opportunity.
              </p>
              <p className="mt-4 max-w-lg text-base leading-relaxed text-rw-muted">
                Connecting students and local workers with flexible retail and dark-store shifts,
                and helping verified employers find reliable shift staff.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDownloadPlatform('android')}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-rw-indigo px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-rw-indigo-hover"
                >
                  <AndroidIcon />
                  Download for Android
                </button>
                <button
                  type="button"
                  onClick={() => setDownloadPlatform('ios')}
                  className="inline-flex min-h-12 items-center gap-2 rounded-full border border-rw-indigo bg-white px-6 py-3 text-sm font-semibold text-rw-indigo transition-colors hover:bg-rw-lavender"
                >
                  <AppleIcon />
                  Download for iOS
                </button>
              </div>
              <p className="mt-3 text-xs text-rw-muted">
                Shifts, KYC verification, QR check-in, and UPI payouts happen inside the Rozora
                Worker mobile app — no web login needed.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-3xl border border-rw-border bg-rw-surface">
                <img
                  src="/images/hero-worker.jpg"
                  alt="Smiling student and shift worker checking flexible local opportunities on smartphone and laptop"
                  width={800}
                  height={600}
                  fetchPriority="high"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. About Rozora */}
        <section id="about" className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
          <h2 className="text-center font-heading text-3xl font-extrabold text-rw-indigo sm:text-4xl">
            About Rozora
          </h2>
          <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="max-w-lg text-base leading-relaxed text-rw-ink">
                Rozora is a flexible shift-opportunity platform that connects students and local
                workers with verified employers through availability-based shift matching. It helps
                workers find shifts that fit their schedules inside our dedicated Android and iOS
                app while enabling stores and businesses to fill staffing gaps quickly with
                pre-funded escrow wages.
              </p>
            </div>
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-3xl border border-rw-border bg-rw-surface">
                <img
                  src="/images/about-team.jpg"
                  alt="Coordinators planning flexible shift schedules together around a workspace table"
                  width={800}
                  height={600}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 3. How Rozora Works */}
        <section id="how-it-works" className="mx-auto max-w-4xl px-6 py-16 lg:px-8">
          <h2 className="text-center font-heading text-3xl font-extrabold text-rw-indigo sm:text-4xl">
            How Rozora Works
          </h2>
          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {HOW_IT_WORKS.map((step) => (
              <article
                key={step.num}
                className={`rounded-2xl ${step.tone} p-6 transition-transform hover:-translate-y-0.5`}
              >
                <div className="flex items-start justify-between gap-4">
                  <span className={`font-heading text-3xl font-extrabold ${step.numColor}`}>
                    {step.num}
                  </span>
                  {step.icon}
                </div>
                <h3 className={`mt-4 font-heading text-lg font-bold ${step.numColor}`}>
                  {step.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-rw-ink">{step.desc}</p>
              </article>
            ))}
          </div>
        </section>

        {/* 4. Opportunities for Workers & Students */}
        <section id="opportunities" className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
          <h2 className="text-center font-heading text-3xl font-extrabold text-rw-indigo sm:text-4xl">
            Opportunities for workers &amp; students
          </h2>
          <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <ul className="space-y-3 text-base font-medium text-rw-ink">
                {WORKER_BENEFITS.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span
                      className="mt-2 h-2 w-2 shrink-0 rounded-full bg-rw-indigo"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDownloadPlatform('android')}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-rw-indigo px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rw-indigo-hover"
                >
                  Find Shifts in Mobile App
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-3xl border border-rw-border bg-rw-surface">
                <img
                  src="/images/opportunities-worker.jpg"
                  alt="Smiling student checking nearby part-time shift options on a mobile phone"
                  width={800}
                  height={600}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 5. Smart Hiring for Employers */}
        <section id="employers" className="mx-auto max-w-6xl px-6 py-16 lg:px-8">
          <h2 className="text-center font-heading text-3xl font-extrabold text-rw-indigo sm:text-4xl">
            Smart hiring for employers
          </h2>
          <div className="mt-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <ul className="space-y-3 text-base font-medium text-rw-ink">
                {EMPLOYER_BENEFITS.map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <span
                      className="mt-2 h-2 w-2 shrink-0 rounded-full bg-rw-indigo"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-8">
                <a
                  href={EMPLOYER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-rw-indigo px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rw-indigo-hover"
                >
                  Hire Talent on Employer Web
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-3xl border border-rw-border bg-rw-surface">
                <img
                  src="/images/employer-hiring.jpg"
                  alt="Store operations manager reviewing shift worker availability on a laptop"
                  width={800}
                  height={600}
                  loading="lazy"
                  className="aspect-[4/3] w-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 6. Smart Scheduling, Smarter Matching */}
        <section id="matching" className="mx-auto max-w-4xl px-6 py-16 lg:px-8">
          <div className="text-center">
            <h2 className="font-heading text-3xl font-extrabold text-rw-indigo sm:text-4xl">
              Smart scheduling smarter matching
            </h2>
            <p className="mt-2 text-sm text-rw-muted sm:text-base">
              Connect the right workers at the right time through availability-based shift matching.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {MATCHING_PILLARS.slice(0, 4).map((pillar) => (
              <div
                key={pillar.title}
                className={`flex flex-col items-center justify-center rounded-2xl ${pillar.tone} px-6 py-7 text-center`}
              >
                <span className={pillar.iconColor}>{pillar.icon}</span>
                <h3 className="mt-3 font-heading text-base font-bold text-rw-indigo">
                  {pillar.title}
                </h3>
              </div>
            ))}
          </div>
          <div className="mx-auto mt-5 max-w-md">
            <div
              className={`flex flex-col items-center justify-center rounded-2xl ${MATCHING_PILLARS[4].tone} px-6 py-7 text-center`}
            >
              <span className={MATCHING_PILLARS[4].iconColor}>{MATCHING_PILLARS[4].icon}</span>
              <h3 className="mt-3 font-heading text-base font-bold text-rw-indigo">
                {MATCHING_PILLARS[4].title}
              </h3>
            </div>
          </div>
        </section>

        {/* 7. Final Mobile Download CTA Card */}
        <section id="download" className="mx-auto max-w-4xl px-6 pb-20 pt-6 lg:px-8">
          <div className="rounded-3xl bg-rw-indigo px-6 py-12 text-center text-white sm:px-12">
            <h2 className="font-heading text-3xl font-extrabold sm:text-4xl">
              Ready to find your perfect match?
            </h2>
            <p className="mt-3 font-heading text-base font-semibold">
              Your Time. Your Skills. <span className="text-rw-peach">Your Opportunity.</span>
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-white/85 sm:text-sm">
              Join Rozora on the mobile app to discover local hourly shifts that fit your schedule.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDownloadPlatform('android')}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-bold text-rw-indigo transition-opacity hover:opacity-90"
              >
                <AndroidIcon />
                Download for Android
              </button>
              <button
                type="button"
                onClick={() => setDownloadPlatform('ios')}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/40 bg-white/10 px-6 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/20"
              >
                <AppleIcon />
                Download for iOS
              </button>
            </div>
          </div>
        </section>
      </main>

      <Footer onOpenDownload={setDownloadPlatform} />

      <DownloadDialog platform={downloadPlatform} onClose={() => setDownloadPlatform(null)} />
    </div>
  );
}
