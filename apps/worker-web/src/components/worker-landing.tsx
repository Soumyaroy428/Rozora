'use client';

import { useState } from 'react';
import { DownloadDialog, type MobilePlatform } from './download-dialog';
import { Footer } from './footer';
import { AndroidIcon, AppleIcon, Header } from './header';
import { ImageCarousel, type CarouselSlide } from './image-carousel';

const EMPLOYER_URL =
  process.env.NEXT_PUBLIC_EMPLOYER_URL ?? 'https://employer-web-alpha.vercel.app';

/** Hero carousel slides from `public/images/` (hero set first, then categories). */
const HERO_SLIDES: readonly CarouselSlide[] = [
  {
    src: '/images/hero-worker.jpg',
    alt: 'Student worker checking flexible local shifts on her phone',
    caption: 'Shifts near your campus',
  },
  {
    src: '/images/opportunities-worker.jpg',
    alt: 'Young worker browsing nearby part-time shift options on a mobile phone',
    caption: 'Pick hours around your classes',
  },
  {
    src: '/images/about-team.jpg',
    alt: 'Team coordinating shift schedules together',
    caption: 'Teams hire verified workers fast',
  },
  {
    src: '/images/employer-hiring.jpg',
    alt: 'Store manager reviewing shift worker availability',
    caption: 'Escrow-backed, on-time pay',
  },
  {
    src: '/images/category-packing.jpg',
    alt: 'Worker packing orders for dispatch',
    caption: 'Store & packing shifts',
  },
  {
    src: '/images/category-marketing.jpg',
    alt: 'Field worker promoting products',
    caption: 'Sales & marketing shifts',
  },
  {
    src: '/images/category-design-tech.jpg',
    alt: 'Design and tech work on a laptop',
    caption: 'Design & tech projects',
  },
  {
    src: '/images/category-elder-care.jpg',
    alt: 'Companion support for an elderly person',
    caption: 'Elder care shifts',
  },
  {
    src: '/images/category-hospital.jpg',
    alt: 'Hospital support visit',
    caption: 'Hospital visits',
  },
  {
    src: '/images/category-kids.jpg',
    alt: 'Kids learning activity session',
    caption: 'Kids activities',
  },
  {
    src: '/images/category-pet-care.jpg',
    alt: 'Pet care and errands',
    caption: 'Pet care & errands',
  },
  {
    src: '/images/category-homework.jpg',
    alt: 'Homework help at home',
    caption: 'Homework & home help',
  },
  {
    src: '/images/category-events.jpg',
    alt: 'Event management setup',
    caption: 'Events & festivals',
  },
];

const STAT_CHIPS = [
  { icon: '₹', title: '₹450 / Shift', sub: '4-Hour Flexible Slots' },
  { icon: '◎', title: '15 Mins Distance', sub: 'Around your college/campus' },
  { icon: '⚡', title: 'Instant UPI Payout', sub: 'Same-day bank transfer' },
] as const;

const BENEFIT_CARDS = [
  {
    title: 'Earn ₹450 in 4 hours',
    desc: 'Get paid instantly via UPI right after your verified shift.',
    icon: (
      <svg
        className="h-7 w-7"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <rect x="3" y="6" width="18" height="13" rx="2" />
        <path strokeLinecap="round" d="M3 10h18M7 15h4" />
      </svg>
    ),
  },
  {
    title: 'Work while you study',
    desc: 'Flexible shifts designed around your college schedule.',
    icon: (
      <svg
        className="h-7 w-7"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 4L2.5 9 12 14l8-4.2V15M7.5 11.5V16c0 1.7 2 3 4.5 3s4.5-1.3 4.5-3v-4.5"
        />
      </svg>
    ),
  },
  {
    title: 'Turn spare time into cash',
    desc: 'Pick short 4-hour gigs within 15 mins of your campus.',
    icon: (
      <svg
        className="h-7 w-7"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <circle cx="12" cy="13" r="7" />
        <path strokeLinecap="round" d="M12 10v3.5l2.5 1.5M9.5 4h5M12 4v2" />
      </svg>
    ),
  },
] as const;

const HOW_IT_WORKS = [
  {
    num: '01',
    title: 'Sign Up Once',
    desc: 'Fill out the 30-second waitlist form with your area.',
    icon: (
      <svg
        className="h-6 w-6 text-rw-indigo"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M6 3h12v18l-2-1.4L14 21l-2-1.4L10 21l-2-1.4L6 21V3z"
        />
        <path strokeLinecap="round" d="M9 8h6M9 12h4" />
      </svg>
    ),
  },
  {
    num: '02',
    title: 'Get Shift Alerts',
    desc: 'Receive nearby 4-hour shift details on WhatsApp.',
    icon: (
      <svg
        className="h-6 w-6 text-rw-indigo"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 3h-15L6 16z"
        />
        <path strokeLinecap="round" d="M10.5 21a1.8 1.8 0 0 0 3 0" />
      </svg>
    ),
  },
  {
    num: '03',
    title: 'Work & Get Paid',
    desc: 'Scan QR at the store & get ₹450 via instant UPI.',
    icon: (
      <svg
        className="h-6 w-6 text-rw-indigo"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.8}
        aria-hidden="true"
      >
        <rect x="3" y="6" width="18" height="13" rx="2" />
        <path strokeLinecap="round" d="M3 10h18M7 15h4" />
      </svg>
    ),
  },
] as const;

const SHIFT_TYPES = [
  {
    label: 'Store, kitchen, and event staff',
    src: '/images/category-packing.jpg',
    alt: 'Worker packing orders for dispatch',
  },
  {
    label: 'Sales, surveys, and field work',
    src: '/images/category-marketing.jpg',
    alt: 'Field worker promoting products',
  },
  {
    label: 'Customer ops and data work',
    src: '/images/category-design-tech.jpg',
    alt: 'Design and tech work on a laptop',
  },
  {
    label: 'Design, content, and tech projects',
    src: '/images/category-design-tech.jpg',
    alt: 'Design and tech work on a laptop',
  },
  {
    label: 'Elder company and hospital visits',
    src: '/images/category-elder-care.jpg',
    alt: 'Companion support for an elderly person',
  },
  {
    label: "Homework, revision, and kids' activities",
    src: '/images/category-kids.jpg',
    alt: 'Kids learning activity session',
  },
  {
    label: 'Pet care, errands, and home setup',
    src: '/images/category-pet-care.jpg',
    alt: 'Pet care and errands',
  },
  {
    label: 'Festivals, events, and trips',
    src: '/images/category-events.jpg',
    alt: 'Event management setup',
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
        {/* 1. Hero — matches the supplied design (screen 1) */}
        <section id="home" className="mx-auto max-w-3xl px-4 pb-14 pt-8 sm:px-6 sm:pt-10 lg:px-8">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rw-lavender px-3.5 py-1.5 text-xs font-bold text-rw-indigo">
              <span aria-hidden="true">⚡</span> Now Live in Kolkata
            </span>
            <h1
              id="main-heading"
              tabIndex={-1}
              className="mt-4 font-heading text-4xl font-extrabold leading-[1.12] text-rw-ink sm:text-5xl"
            >
              Short-Term 4-Hour Shifts Near Your College. You Work, We Pay, Instantly.
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-rw-ink sm:text-lg">
              Earn ₹450 per shift within 15 mins of your campus. 100% Free to apply • No hidden
              fees.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={() => setDownloadPlatform('android')}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-rw-orange px-8 py-3 text-base font-bold text-white shadow-sm transition-colors hover:bg-rw-orange-hover focus:outline-none focus:ring-2 focus:ring-rw-orange focus:ring-offset-2"
              >
                Apply in 30 Seconds <span aria-hidden="true">→</span>
              </button>
              <p className="mt-3 text-sm font-semibold text-rw-indigo">
                <span aria-hidden="true">★</span> No prior experience required
              </p>
            </div>
          </div>

          <div className="mt-8">
            <ImageCarousel slides={HERO_SLIDES} />
          </div>

          <ul className="mt-5 grid grid-cols-3 gap-2 sm:gap-3" aria-label="Shift highlights">
            {STAT_CHIPS.map((chip) => (
              <li
                key={chip.title}
                className="rounded-2xl border border-rw-border bg-rw-surface px-3 py-2.5 text-center shadow-sm"
              >
                <span className="block text-base font-extrabold text-rw-orange" aria-hidden="true">
                  {chip.icon}
                </span>
                <span className="mt-0.5 block text-xs font-bold text-rw-ink sm:text-sm">
                  {chip.title}
                </span>
                <span className="mt-0.5 block text-[11px] leading-snug text-rw-muted sm:text-xs">
                  {chip.sub}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* 2. Benefits — matches screen 1 lower cards */}
        <section id="about" className="mx-auto max-w-3xl px-4 pb-14 sm:px-6 lg:px-8">
          <h2 className="text-center font-heading text-3xl font-extrabold text-rw-ink sm:text-4xl">
            Start Earning, Working and Growing with Rozora
          </h2>
          <div className="mt-8 grid gap-4">
            {BENEFIT_CARDS.map((card) => (
              <article
                key={card.title}
                className="flex items-start gap-4 rounded-3xl bg-rw-lavender px-5 py-5 shadow-sm transition-transform hover:-translate-y-0.5"
              >
                <span className="shrink-0 text-rw-indigo">{card.icon}</span>
                <span>
                  <h3 className="font-heading text-lg font-bold text-rw-ink">{card.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-rw-ink">{card.desc}</p>
                </span>
              </article>
            ))}
          </div>
          <div className="mt-4 flex items-start gap-4 rounded-3xl bg-rw-lavender px-5 py-5 shadow-sm">
            <span className="shrink-0 text-rw-indigo" aria-hidden="true">
              <svg
                className="h-7 w-7"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z"
                />
                <path strokeLinecap="round" strokeLinejoin="round" d="m9 12 2 2 4-4.5" />
              </svg>
            </span>
            <span>
              <h3 className="font-heading text-lg font-bold text-rw-ink">
                100% Safe &amp; Zero fees
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-rw-ink">
                KYC-verified stores with guaranteed payouts and zero fees.
              </p>
            </span>
          </div>
        </section>

        {/* 3. How it works — matches screen 2 */}
        <section id="how-it-works" className="mx-auto max-w-3xl px-4 pb-14 sm:px-6 lg:px-8">
          <h2 className="text-center font-heading text-3xl font-extrabold uppercase tracking-wide text-rw-ink sm:text-4xl">
            How It Works
          </h2>
          <ol className="mt-8 grid gap-4">
            {HOW_IT_WORKS.map((step) => (
              <li
                key={step.num}
                className="flex items-start gap-4 rounded-3xl border border-rw-border bg-rw-surface px-5 py-4 shadow-sm"
              >
                <span className="font-heading text-2xl font-extrabold text-rw-indigo">
                  {step.num}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <h3 className="font-heading text-lg font-bold text-rw-ink">{step.title}</h3>
                    <span className="shrink-0">{step.icon}</span>
                  </span>
                  <p className="mt-1 text-sm leading-relaxed text-rw-muted">{step.desc}</p>
                </span>
              </li>
            ))}
          </ol>
        </section>

        {/* 4. Type of shifts — matches screen 2 */}
        <section id="opportunities" className="mx-auto max-w-3xl px-4 pb-14 sm:px-6 lg:px-8">
          <h2 className="text-center font-heading text-3xl font-extrabold uppercase tracking-wide text-rw-ink sm:text-4xl">
            Type of Shifts
          </h2>
          <ul className="mt-8 grid gap-4 rounded-3xl border border-rw-border bg-rw-surface p-5 shadow-sm sm:grid-cols-2">
            {SHIFT_TYPES.map((item) => (
              <li
                key={item.label}
                className="overflow-hidden rounded-2xl border border-rw-border bg-white shadow-sm"
              >
                <img
                  src={item.src}
                  alt={item.alt}
                  width={400}
                  height={260}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover"
                />
                <span className="flex items-start gap-2.5 px-4 py-3 text-sm font-semibold text-rw-ink sm:text-base">
                  <span className="mt-0.5 shrink-0 text-rw-indigo" aria-hidden="true">
                    ✳
                  </span>
                  <span>{item.label}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-center text-sm text-rw-muted">
            Every shift is booked, verified and paid inside the Rozora Worker mobile app — download
            it to see live openings near you.
          </p>
        </section>

        {/* 5. Employer hiring (kept) */}
        <section id="employers" className="mx-auto max-w-4xl px-4 pb-14 sm:px-6 lg:px-8">
          <h2 className="text-center font-heading text-3xl font-extrabold text-rw-ink sm:text-4xl">
            Smart hiring for employers
          </h2>
          <div className="mt-8 grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
            <p className="text-base leading-relaxed text-rw-ink lg:col-span-6">
              Post a shift in minutes and fill it with KYC-verified nearby workers. Wages are locked
              in escrow up front, check-ins are guarded by a rotating store QR and geofence, and
              attendance settles automatically.
            </p>
            <div className="lg:col-span-6">
              <a
                href={EMPLOYER_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-rw-indigo px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rw-indigo-hover"
              >
                Hire Talent on Employer Web <span aria-hidden="true">→</span>
              </a>
            </div>
          </div>
        </section>

        {/* 6. Final CTA — matches screen 2 dark card */}
        <section id="download" className="mx-auto max-w-3xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="rounded-[2rem] bg-rw-indigo px-6 py-10 text-center text-white shadow-sm sm:px-12">
            <h2 className="font-heading text-3xl font-extrabold sm:text-4xl">
              Ready to earn ₹450 in 4 hours?
            </h2>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setDownloadPlatform('android')}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-rw-orange px-8 py-3 text-base font-bold text-white transition-colors hover:bg-rw-orange-hover focus:outline-none focus:ring-2 focus:ring-white focus:ring-offset-2 focus:ring-offset-rw-indigo"
              >
                Join Early Access
              </button>
              <button
                type="button"
                onClick={() => setDownloadPlatform('ios')}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/40 bg-white/10 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-white/20"
              >
                <AppleIcon /> iOS
              </button>
            </div>
            <p className="mt-4 text-sm font-semibold text-white/90">
              <span aria-hidden="true">★</span> 100% Free • No registration fees
            </p>
            <div className="mt-5 flex items-center justify-center gap-2 text-xs text-white/70">
              <AndroidIcon />
              <span>Android &amp; iOS — sign in inside the app with OTP</span>
            </div>
          </div>
          <p className="mt-4 text-center text-xs font-semibold text-rw-muted">
            rozora-worker.vercel.app • @rozora2026
          </p>
        </section>
      </main>

      <Footer onOpenDownload={setDownloadPlatform} />

      <DownloadDialog platform={downloadPlatform} onClose={() => setDownloadPlatform(null)} />
    </div>
  );
}
