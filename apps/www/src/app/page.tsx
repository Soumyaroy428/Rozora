import { Nav } from '@/components/nav';
import { Footer } from '@/components/footer';
import { Button } from '@/components/button';

const EMPLOYER_URL =
  process.env.NEXT_PUBLIC_EMPLOYER_URL ?? 'https://employer-web-alpha.vercel.app';
const WORKER_URL = process.env.NEXT_PUBLIC_WORKER_URL ?? 'https://worker-web-alpha.vercel.app';

interface ServiceCategory {
  title: string;
  tag: string;
  rate: string;
  description: string;
  image: string;
  alt: string;
  objectPosition?: string;
}

const SERVICE_CATEGORIES: readonly ServiceCategory[] = [
  {
    title: 'Order Packing & Dispatch',
    tag: 'Warehouse',
    rate: '₹120–160/hr',
    description: 'Fast e-commerce packing, labeling, and counter dispatch shifts near you.',
    image: '/images/packing-order.webp',
    alt: 'Worker packing footwear orders at a fulfillment desk',
    objectPosition: 'object-center',
  },
  {
    title: 'Tech & Coding Support',
    tag: 'Digital',
    rate: '₹200–350/hr',
    description: 'Collaborative web, QA, spreadsheet, and campus software project assistance.',
    image: '/images/coding-together.webp',
    alt: 'Three collaborators working together on laptops outdoors',
    objectPosition: 'object-top',
  },
  {
    title: 'Event & Ops Coordination',
    tag: 'Events',
    rate: '₹150–250/hr',
    description: 'Check-in desks, booth operations, and on-site scheduling for local events.',
    image: '/images/event-management.webp',
    alt: 'Event team coordinating schedules on laptops',
    objectPosition: 'object-top',
  },
  {
    title: 'Elder Care & Errands',
    tag: 'Care',
    rate: '₹140–220/hr',
    description: 'Trusted companionship, grocery drop-offs, and daily household check-ins.',
    image: '/images/elder-company.webp',
    alt: 'Caregiver assisting an older woman with grocery bags',
    objectPosition: 'object-top',
  },
  {
    title: 'Home & Study Assistance',
    tag: 'Home',
    rate: '₹120–200/hr',
    description: 'Organizing, study group facilitation, and everyday home support shifts.',
    image: '/images/home-assistance.webp',
    alt: 'Group collaborating around a sunlit home study table',
    objectPosition: 'object-center',
  },
  {
    title: 'Hospital & Clinic Visits',
    tag: 'Health Support',
    rate: '₹180–280/hr',
    description: 'Appointment accompaniment, vitals tracking, and calm clinic visit support.',
    image: '/images/hospital-visits.webp',
    alt: 'Assistants helping a senior check blood pressure at a table',
    objectPosition: 'object-top',
  },
  {
    title: 'Kids Activities & Tutoring',
    tag: 'Education',
    rate: '₹150–260/hr',
    description: 'After-school homework guidance, crafts, and supervised learning sessions.',
    image: '/images/kids-activities.webp',
    alt: 'Tutor guiding a student through a school project',
    objectPosition: 'object-top',
  },
  {
    title: 'Marketing & Promotions',
    tag: 'Field Ops',
    rate: '₹140–240/hr',
    description: 'Store launches, campus outreach, flyer campaigns, and brand activations.',
    image: '/images/marketing-jobs.webp',
    alt: 'Marketing team holding letters spelling MARKETING on stairs',
    objectPosition: 'object-top',
  },
  {
    title: 'Pet Care & Sitting',
    tag: 'Lifestyle',
    rate: '₹130–210/hr',
    description: 'Reliable dog walking, feeding schedules, and friendly in-home pet sitting.',
    image: '/images/pet-care.webp',
    alt: 'Two caregivers smiling with a puppy on a living room sofa',
    objectPosition: 'object-top',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Post or Claim a Shift',
    description:
      'Businesses post clear shifts with exact hourly pay and micro-SOP instructions. Verified locals claim nearby work in three taps.',
  },
  {
    step: '02',
    title: 'Rotating QR + GPS + Selfie',
    description:
      'On arrival, workers scan a live 30-second rotating counter QR code with geofence and selfie verification — zero proxy check-ins.',
  },
  {
    step: '03',
    title: 'Instant UPI Payout',
    description:
      'Once the manager approves checkout, funds settle straight from escrow to the worker’s UPI account with a full audit receipt.',
  },
];

const BRAND_MARKS = [
  {
    name: 'Primary Wordmark',
    file: 'Public/Rozora.png → /images/rozora-wordmark.png',
    usage: 'Hero headers, onboarding screens, invoices, and marketing banners.',
    image: '/images/rozora-wordmark.png',
    alt: 'Rozora primary logo — Find Work Near You',
  },
  {
    name: 'Compact Emblem',
    file: 'Public/smallLogo.jpeg → /images/rozora-mark.jpg',
    usage: 'App icons, social avatars, shareable earning cards, and compact badges.',
    image: '/images/rozora-mark.webp',
    alt: 'Rozora compact logo — Work, Earn, Grow',
  },
];

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-900">
      <Nav />

      <main className="flex-1 pt-24">
        {/* ---------- Asymmetric Photographic Hero ---------- */}
        <section className="mx-auto max-w-7xl px-6 pt-8 pb-20 lg:pt-14 lg:pb-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
            <div className="lg:col-span-6">
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
                Verified Local Workforce
              </p>
              <h1 className="font-heading text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl lg:text-[3.5rem]">
                Trusted local help.
                <br />
                Filled in minutes.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Rozora connects neighborhood businesses and families with KYC-verified workers for
                packing, events, tutoring, care, and tech shifts — verified by rotating QR + GPS
                check-ins with instant UPI payouts.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a href={`${EMPLOYER_URL}/onboarding`}>
                  <Button variant="primary" size="lg">
                    Post a shift
                  </Button>
                </a>
                <a href="#categories">
                  <Button variant="outline" size="lg">
                    Explore 9 categories
                  </Button>
                </a>
              </div>

              <dl className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-slate-200 pt-6 tabular-nums">
                <div>
                  <dt className="text-xs font-medium text-slate-500">Local Categories</dt>
                  <dd className="mt-1 font-heading text-2xl font-bold text-slate-900">9</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">QR Rotation</dt>
                  <dd className="mt-1 font-heading text-2xl font-bold text-slate-900">30s</dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-slate-500">Check-In Proof</dt>
                  <dd className="mt-1 font-heading text-2xl font-bold text-[#0f766e]">QR + GPS</dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-6">
              <div className="grid grid-cols-12 gap-3 sm:gap-4">
                <div className="col-span-7 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <img
                      src="/images/packing-order.webp"
                      alt="Worker packing e-commerce orders"
                      className="h-full w-full object-cover object-center"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs">
                    <span className="font-semibold text-slate-900">Order Packing Shift</span>
                    <span className="font-semibold text-[#0f766e] tabular-nums">₹480 · 4 hrs</span>
                  </div>
                </div>

                <div className="col-span-5 row-span-2 flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="min-h-[260px] flex-1 overflow-hidden">
                    <img
                      src="/images/elder-company.webp"
                      alt="Caregiver supporting a senior at home"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div className="border-t border-slate-200 px-3.5 py-3 text-xs">
                    <p className="font-semibold text-slate-900">Elder Care Companion</p>
                    <p className="mt-0.5 text-slate-500 tabular-nums">KYC Verified · 1.2 km</p>
                  </div>
                </div>

                <div className="col-span-7 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="aspect-[16/9] w-full overflow-hidden">
                    <img
                      src="/images/coding-together.webp"
                      alt="Developers collaborating on laptops"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-4 py-2.5 text-xs">
                    <span className="font-semibold text-slate-900">Tech &amp; Campus Projects</span>
                    <span className="rounded bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
                      Instant UPI
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- All 9 Public Service Categories Gallery ---------- */}
        <section id="categories" className="border-y border-slate-200 bg-white py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-8 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
                  Shift Gallery · Public Assets
                </p>
                <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                  Real work across nine everyday categories
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-slate-600">
                Every photograph below is loaded directly from{' '}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-800">
                  Public/
                </code>{' '}
                and verified in the live landing page layout.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {SERVICE_CATEGORIES.map((item) => (
                <article
                  key={item.title}
                  className="group overflow-hidden rounded-xl border border-slate-200 bg-[#f8fafc] transition-colors hover:border-[#0f766e]"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    <img
                      src={item.image}
                      alt={item.alt}
                      className={`h-full w-full object-cover ${item.objectPosition ?? 'object-center'} transition-transform duration-300 group-hover:scale-[1.03]`}
                    />
                  </div>
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold uppercase tracking-wider text-[#0f766e]">
                        {item.tag}
                      </span>
                      <span className="font-semibold text-slate-700 tabular-nums">{item.rate}</span>
                    </div>
                    <h3 className="mt-2 font-heading text-lg font-bold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {item.description}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ---------- How It Works ---------- */}
        <section id="features" className="mx-auto max-w-7xl px-6 py-20">
          <div id="how-it-works" className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
              How Rozora Works
            </p>
            <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Three steps from shift need to settled payout
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 border-t border-slate-200 pt-10 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => (
              <div key={item.step}>
                <p className="font-heading text-sm font-bold text-[#0f766e] tabular-nums">
                  {item.step}
                </p>
                <h3 className="mt-2 font-heading text-xl font-bold text-slate-900">{item.title}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ---------- Employers & Workers Split ---------- */}
        <section className="mx-auto max-w-7xl px-6 pb-20">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div
              id="employers"
              className="rounded-2xl border border-[#115e59] bg-[#0f766e] p-8 sm:p-10 text-white"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-100">
                For Employers
              </p>
              <h2 className="mt-2 font-heading text-2xl font-bold sm:text-3xl">
                Staff counters, events, and home needs on demand
              </h2>
              <ul className="mt-6 space-y-3 text-sm text-teal-50">
                <li>• KYC-verified workers with Aadhaar, PAN, and UPI checks</li>
                <li>• Live 30-second rotating QR counter attendance screen</li>
                <li>• 1-tap shift approval, pro-rata controls, and GST invoices</li>
              </ul>
              <a href={`${EMPLOYER_URL}/onboarding`} className="mt-8 inline-block">
                <Button
                  variant="secondary"
                  size="lg"
                  className="!bg-white !text-[#0f766e] hover:!bg-teal-50"
                >
                  Open Employer Portal
                </Button>
              </a>
            </div>

            <div id="workers" className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-700">
                For Workers
              </p>
              <h2 className="mt-2 font-heading text-2xl font-bold text-slate-900 sm:text-3xl">
                Pick flexible nearby shifts around your schedule
              </h2>
              <ul className="mt-6 space-y-3 text-sm text-slate-600">
                <li>• Filter nearby shifts by distance, pay, and evening/weekend slots</li>
                <li>• Clear micro-SOP instructions and gate details before arriving</li>
                <li>• Instant UPI payouts after checkout — no waiting until month-end</li>
              </ul>
              <a href={WORKER_URL} className="mt-8 inline-block">
                <Button variant="primary" size="lg">
                  Find Work Near You
                </Button>
              </a>
            </div>
          </div>
        </section>

        {/* ---------- Pricing ---------- */}
        <section id="pricing" className="border-t border-slate-200 bg-white py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
                Pricing
              </p>
              <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Pay only when a shift is completed
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 bg-[#f8fafc] p-8">
                <h3 className="font-heading text-xl font-bold text-slate-900">
                  Open Shift Marketplace
                </h3>
                <p className="mt-2 font-heading text-3xl font-extrabold text-slate-900 tabular-nums">
                  15% <span className="text-sm font-medium text-slate-500">platform fee</span>
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Broadcast shifts to all nearby KYC-verified workers with escrow, QR/GPS check-in,
                  standby backup, and instant UPI settlement included.
                </p>
              </div>

              <div className="rounded-xl border border-[#0f766e] bg-[#f8fafc] p-8">
                <h3 className="font-heading text-xl font-bold text-slate-900">
                  Direct Invite Favorites
                </h3>
                <p className="mt-2 font-heading text-3xl font-extrabold text-[#0f766e] tabular-nums">
                  10% <span className="text-sm font-medium text-slate-500">platform fee</span>
                </p>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Re-invite past high-rated workers in one tap with the same verified attendance
                  proof, escrow safety, and automated GST invoices.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ---------- Brand Assets Verification ---------- */}
        <section id="company" className="border-t border-slate-200 bg-[#f8fafc] py-20">
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0f766e]">
                Brand Assets · Verification
              </p>
              <h2 className="mt-2 font-heading text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Official Rozora marks from Public/
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
              {BRAND_MARKS.map((mark) => (
                <div
                  key={mark.name}
                  className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white sm:flex-row"
                >
                  <div className="flex h-48 w-full shrink-0 items-center justify-center border-b border-slate-200 bg-[#f8fafc] p-6 sm:h-auto sm:w-56 sm:border-r sm:border-b-0">
                    <img
                      src={mark.image}
                      alt={mark.alt}
                      className="max-h-36 w-auto object-contain"
                    />
                  </div>
                  <div className="flex flex-col justify-center p-6">
                    <h3 className="font-heading text-lg font-bold text-slate-900">{mark.name}</h3>
                    <p className="mt-1 font-mono text-xs text-slate-500">{mark.file}</p>
                    <p className="mt-3 text-sm leading-relaxed text-slate-600">{mark.usage}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
