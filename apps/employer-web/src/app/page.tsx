import Link from 'next/link';
import { LandingButton } from '../components/landing/button';
import { Footer } from '../components/landing/footer';
import { Nav } from '../components/landing/nav';

const PROCESS_STEPS = [
  'Create employer account',
  'Post your job',
  'Select verified workers',
  'Track work & manage payments',
] as const;

const EMPLOYER_FEATURES = [
  'Quick Job Posting',
  'Smart Worker Matching',
  'Verified Worker Profiles',
  'Flexible Shift Management',
  'Real-Time Attendance Tracking',
  'Hourly Payment Management',
  'Direct Worker Communication',
  'Performance Reports',
  'Quick Worker Replacement',
  'Payment History & Invoices',
] as const;

const WHY_POINTS = [
  'Less hiring hassle',
  'Trusted workforce',
  'Faster recruitment',
  'Easy attendance tracking',
  'Transparent payments',
] as const;

const WHO_CARDS = [
  {
    id: 'warehouse',
    title: 'Warehouse Owners',
    description: 'Sorting, scanning, and packaging',
  },
  {
    id: 'office',
    title: 'Companies & Office',
    description: 'Simply staff your requirements',
  },
  {
    id: 'restaurant',
    title: 'Restaurant Owners',
    description: 'Find reliable staff for every shift',
  },
  {
    id: 'ecommerce',
    title: 'E-commerce Business',
    description: 'Order packing, labelling and dispatch',
  },
  {
    id: 'shop',
    title: 'Shop Owners',
    description: 'Manage your workforce easily',
  },
  {
    id: 'retail',
    title: 'Retail & Supermarkets',
    description: 'Grocery packing and stock handling',
  },
] as const;

function HeroDashboardArt() {
  return (
    <svg
      className="mx-auto h-auto w-full max-w-[300px] drop-shadow-2xl sm:max-w-[440px] lg:max-w-[620px]"
      viewBox="0 0 640 500"
      fill="none"
      role="img"
      aria-label="Rozora employer dashboard on a laptop"
    >
      <rect x="70" y="30" width="500" height="350" rx="24" fill="#0f172a" />
      <rect x="88" y="48" width="464" height="314" rx="14" fill="#f8fafc" />
      <rect x="88" y="48" width="464" height="42" rx="14" fill="#0f766e" />
      <circle cx="118" cy="69" r="9" fill="#ffffff" opacity="0.9" />
      <rect x="138" y="63" width="150" height="12" rx="6" fill="#ffffff" opacity="0.75" />
      <rect x="88" y="90" width="96" height="272" fill="#ecfdf5" />
      <rect x="104" y="112" width="64" height="26" rx="8" fill="#0f766e" />
      <rect x="104" y="150" width="64" height="26" rx="8" fill="#ccfbf1" />
      <rect x="104" y="188" width="64" height="26" rx="8" fill="#ccfbf1" />
      <rect x="104" y="226" width="64" height="26" rx="8" fill="#ccfbf1" />
      <rect x="204" y="112" width="150" height="84" rx="14" fill="#ffffff" stroke="#e2e8f0" />
      <rect x="220" y="130" width="90" height="12" rx="6" fill="#cbd5e1" />
      <rect x="220" y="152" width="60" height="20" rx="6" fill="#0f766e" />
      <rect x="372" y="112" width="150" height="84" rx="14" fill="#ffffff" stroke="#e2e8f0" />
      <rect x="388" y="130" width="90" height="12" rx="6" fill="#cbd5e1" />
      <rect x="388" y="152" width="60" height="20" rx="6" fill="#f59e0b" />
      <rect x="204" y="216" width="318" height="146" rx="14" fill="#ffffff" stroke="#e2e8f0" />
      <rect x="236" y="292" width="34" height="46" rx="6" fill="#0f766e" opacity="0.35" />
      <rect x="284" y="268" width="34" height="70" rx="6" fill="#0f766e" opacity="0.55" />
      <rect x="332" y="278" width="34" height="60" rx="6" fill="#0f766e" opacity="0.75" />
      <rect x="380" y="248" width="34" height="90" rx="6" fill="#0f766e" />
      <rect x="428" y="260" width="34" height="78" rx="6" fill="#f59e0b" opacity="0.8" />
      <polyline
        points="236,290 284,262 332,272 380,240 428,254 486,232"
        stroke="#115e59"
        strokeWidth="4"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="486" cy="232" r="7" fill="#115e59" />
      <rect x="204" y="232" width="120" height="12" rx="6" fill="#cbd5e1" />
      <polygon points="40,380 600,380 640,440 0,440" fill="#1e293b" />
      <rect x="270" y="396" width="100" height="12" rx="6" fill="#334155" />
    </svg>
  );
}

function WhyTabletArt() {
  return (
    <svg
      className="h-auto w-full max-w-[260px] drop-shadow-2xl sm:max-w-[340px] lg:max-w-[440px]"
      viewBox="0 0 480 560"
      fill="none"
      role="img"
      aria-label="Rozora app on a tablet"
    >
      <rect x="60" y="20" width="360" height="520" rx="36" fill="#0f172a" />
      <rect x="80" y="44" width="320" height="472" rx="22" fill="#f8fafc" />
      <rect x="80" y="44" width="320" height="56" rx="22" fill="#0f766e" />
      <rect x="104" y="66" width="110" height="14" rx="7" fill="#ffffff" opacity="0.85" />
      <circle cx="368" cy="72" r="10" fill="#ffffff" opacity="0.85" />
      <rect x="104" y="124" width="272" height="120" rx="16" fill="#ccfbf1" />
      <circle cx="150" cy="168" r="22" fill="#0f766e" opacity="0.5" />
      <rect x="104" y="212" width="160" height="14" rx="7" fill="#0f766e" opacity="0.65" />
      <rect x="104" y="264" width="272" height="64" rx="14" fill="#ffffff" stroke="#e2e8f0" />
      <circle cx="128" cy="296" r="14" fill="#f59e0b" opacity="0.8" />
      <rect x="154" y="284" width="120" height="10" rx="5" fill="#cbd5e1" />
      <rect x="154" y="302" width="80" height="10" rx="5" fill="#e2e8f0" />
      <rect x="104" y="344" width="272" height="64" rx="14" fill="#ffffff" stroke="#e2e8f0" />
      <circle cx="128" cy="376" r="14" fill="#0f766e" opacity="0.8" />
      <rect x="154" y="364" width="120" height="10" rx="5" fill="#cbd5e1" />
      <rect x="154" y="382" width="80" height="10" rx="5" fill="#e2e8f0" />
      <rect x="104" y="424" width="272" height="48" rx="24" fill="#0f766e" />
      <rect x="176" y="442" width="128" height="12" rx="6" fill="#ffffff" opacity="0.9" />
    </svg>
  );
}

function FeaturePanelArt({ variant }: { variant: 'laptop' | 'presenter' }) {
  const gradientId = variant === 'laptop' ? 'feature-panel-laptop' : 'feature-panel-presenter';
  return (
    <svg
      className="hidden w-full rounded-[2rem] shadow-2xl lg:block"
      viewBox="0 0 420 340"
      fill="none"
      role="img"
      aria-label={
        variant === 'laptop'
          ? 'Professional carrying a laptop'
          : 'Employer presenting workforce plans'
      }
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#115e59" />
          <stop offset="55%" stopColor="#0f766e" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="420" height="340" rx="32" fill={`url(#${gradientId})`} />
      <circle cx="350" cy="60" r="90" fill="#ffffff" opacity="0.12" />
      <circle cx="60" cy="300" r="110" fill="#ffffff" opacity="0.08" />
      {variant === 'laptop' ? (
        <>
          <rect x="130" y="110" width="160" height="110" rx="10" fill="#0f172a" />
          <rect x="142" y="122" width="136" height="86" rx="6" fill="#f8fafc" />
          <rect x="108" y="220" width="204" height="14" rx="7" fill="#0f172a" />
          <rect x="156" y="142" width="52" height="10" rx="5" fill="#0f766e" />
          <rect x="156" y="160" width="80" height="10" rx="5" fill="#cbd5e1" />
          <rect x="156" y="178" width="64" height="10" rx="5" fill="#e2e8f0" />
        </>
      ) : (
        <>
          <rect x="110" y="80" width="200" height="130" rx="12" fill="#f8fafc" />
          <rect x="132" y="170" width="26" height="24" rx="4" fill="#0f766e" opacity="0.45" />
          <rect x="168" y="150" width="26" height="44" rx="4" fill="#0f766e" opacity="0.7" />
          <rect x="204" y="158" width="26" height="36" rx="4" fill="#f59e0b" opacity="0.85" />
          <rect x="240" y="132" width="26" height="62" rx="4" fill="#0f766e" />
          <rect x="196" y="210" width="28" height="46" rx="4" fill="#0f172a" opacity="0.85" />
          <rect x="132" y="98" width="110" height="12" rx="6" fill="#cbd5e1" />
        </>
      )}
    </svg>
  );
}

const WHO_ICONS: Record<(typeof WHO_CARDS)[number]['id'], string> = {
  warehouse:
    'M20.25 7.5l-.625 10.632a2.25 2.25 0 01-2.247 2.118H6.622a2.25 2.25 0 01-2.247-2.118L3.75 7.5a2.25 2.25 0 012.25-2.25h12a2.25 2.25 0 012.25 2.25zM3.75 7.5h16.5M7.5 9v6m9-6v6m-4.5-6v3.75',
  office:
    'M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21',
  restaurant:
    'M3 3v7.5a3 3 0 003 3v7.5m0-15v18m6-18v6a4.5 4.5 0 01-4.5 4.5M12 3v18m0-9h4.5M12 12a8.25 8.25 0 01-4.5-8.25M16.5 3c1.5 2.25 1.5 4.5 0 6.75',
  ecommerce:
    'M15.75 10.5V6a3.75 3.75 0 10-7.5 0v4.5m11.356-1.993l1.263 12c.07.665-.45 1.243-1.119 1.243H4.25a1.125 1.125 0 01-1.12-1.243l1.264-12A1.125 1.125 0 015.513 7.5h12.974c.576 0 1.059.435 1.119 1.007z',
  shop: 'M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 00-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 00-16.536-1.84M7.5 14.25L5.106 5.272M6 20.25a.75.75 0 11-1.5 0 .75.75 0 011.5 0zm12.75 0a.75.75 0 11-1.5 0 .75.75 0 011.5 0z',
  retail: 'M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z',
};

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen overflow-x-clip bg-neutral-950 text-white">
      <Nav />

      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-gradient-to-b from-sky-300 via-brand to-neutral-950 pt-32 pb-20 px-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rotate-12 rounded-[3rem] bg-brand/40 blur-2xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 bottom-10 h-56 w-56 -rotate-12 rounded-[3rem] bg-sky-400/30 blur-2xl"
        />
        <div className="relative mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 lg:grid-cols-2">
          <div className="rounded-[2rem] rounded-tr-[6rem] border border-white/25 bg-white/10 p-8 shadow-2xl backdrop-blur-md md:p-12">
            <img
              src="/logo.png"
              alt="Rozora — Find Work Near You"
              className="mb-6 h-12 w-auto rounded-xl bg-white/90 p-2 object-contain"
            />
            <h1 className="mb-3 font-heading text-5xl font-extrabold tracking-tight md:text-6xl">
              Let&apos;s get Rozora
            </h1>
            <p className="mb-5 text-sm font-semibold uppercase tracking-[0.2em] text-brand-light">
              Your business deserves better people
            </p>
            <p className="mb-6 text-lg leading-relaxed text-white/90">
              Hire flexible, verified part-time workers whenever your business needs them.
            </p>
            <ul className="space-y-2 text-base text-white">
              {['Flexible working hours', 'Hourly-based payments', 'Quick worker hiring'].map(
                (item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-white"
                    />
                    {item}
                  </li>
                ),
              )}
            </ul>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/login?mode=register">
                <LandingButton variant="accent" size="lg">
                  Get started free
                </LandingButton>
              </Link>
              <a href="#how-it-works">
                <LandingButton variant="ghost" size="lg" className="text-white hover:bg-white/10">
                  See how it works
                </LandingButton>
              </a>
            </div>
          </div>

          <div>
            <HeroDashboardArt />
            <p className="mt-6 max-w-md text-lg leading-relaxed text-white/85">
              Find, hire and manage verified workers effortlessly. Rozora makes workforce management
              faster, smarter and more reliable.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- How Rozora Works ---------- */}
      <section id="how-it-works" className="bg-neutral-950 px-6 py-24">
        <div className="mx-auto max-w-7xl">
          <div className="mb-14 text-center">
            <h2 className="font-heading text-4xl font-extrabold tracking-tight md:text-5xl">
              How Rozora Works?
            </h2>
            <p className="mt-2 text-2xl font-bold text-amber-500">Work Process</p>
          </div>
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((step, index) => (
              <li
                key={step}
                className="rounded-[1.75rem] border border-white/15 bg-gradient-to-b from-brand-dark via-brand to-sky-300 p-8 text-center shadow-lg"
              >
                <span className="mb-4 block text-xs font-bold uppercase tracking-[0.25em] text-white/70">
                  Step {index + 1}
                </span>
                <h3 className="font-heading text-base font-bold uppercase leading-snug sm:text-lg lg:text-xl">
                  {step}
                </h3>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Powerful Employer Features ---------- */}
      <section
        id="features"
        className="relative overflow-hidden bg-gradient-to-b from-neutral-950 via-brand to-sky-300 px-6 py-24"
      >
        <div className="relative mx-auto max-w-7xl">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.2fr_1fr]">
            <FeaturePanelArt variant="laptop" />
            <div>
              <h2 className="mb-6 font-heading text-4xl font-extrabold tracking-tight md:text-5xl">
                Powerful Employer Features
              </h2>
              <ul className="space-y-2.5 text-base md:text-lg">
                {EMPLOYER_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-white"
                    />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
            <FeaturePanelArt variant="presenter" />
          </div>
        </div>
      </section>

      {/* ---------- Why Choose Rozora ---------- */}
      <section id="why-rozora" className="relative overflow-hidden bg-neutral-950 px-6 py-24">
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <div>
            <h2 className="mb-8 font-heading text-4xl font-extrabold tracking-tight md:text-5xl">
              Why Choose Rozora?
            </h2>
            <ul className="space-y-4">
              {WHY_POINTS.map((point) => (
                <li
                  key={point}
                  className="rounded-full border border-white/20 bg-gradient-to-r from-brand to-sky-300 px-8 py-4 text-center text-base font-semibold uppercase tracking-wider shadow-lg"
                >
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex justify-center lg:justify-end">
            <WhyTabletArt />
          </div>
        </div>
      </section>

      {/* ---------- Who Can Use Rozora ---------- */}
      <section
        id="who-can-use"
        className="bg-gradient-to-b from-neutral-950 via-brand to-sky-300 px-6 py-24"
      >
        <div className="mx-auto max-w-7xl">
          <h2 className="font-heading text-4xl font-extrabold tracking-tight md:text-5xl">
            Who can use Rozora?
          </h2>
          <p className="mt-3 text-lg text-white/85">
            Reliable workforce for your everyday business operations.
          </p>
          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {WHO_CARDS.map((card) => (
              <div
                key={card.id}
                className="rounded-3xl border border-white/20 bg-white/10 p-6 backdrop-blur-sm transition-colors hover:bg-white/15"
              >
                <div className="mb-5 flex h-28 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-light/30 to-white/10">
                  <svg
                    className="h-14 w-14 text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={1.25}
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d={WHO_ICONS[card.id]} />
                  </svg>
                </div>
                <h3 className="font-heading text-lg font-bold">{card.title}</h3>
                <p className="mt-1 text-sm text-white/80">{card.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section
        id="get-started"
        className="relative overflow-hidden bg-gradient-to-b from-neutral-950 via-brand to-sky-400 px-6 py-28"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 -rotate-12 rounded-[3rem] bg-sky-300/30 blur-2xl"
        />
        <div className="relative mx-auto max-w-4xl text-center">
          <h2 className="font-heading text-4xl font-extrabold tracking-tight md:text-6xl">
            Your workload, our workforce
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-xl leading-relaxed text-white/90">
            Find the right people, at the right time, for the right job.
          </p>
          <p className="mx-auto mt-2 max-w-2xl text-xl font-semibold text-white">
            Let Rozora take care of your staffing needs.
          </p>
          <div className="mt-10">
            <Link href="/login?mode=register">
              <LandingButton variant="accent" size="lg" className="px-10">
                Hire with Rozora — Get started today
              </LandingButton>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
