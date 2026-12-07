import Link from 'next/link';
import { Nav } from '@/components/nav';
import { Footer } from '@/components/footer';
import { Button } from '@/components/button';
import { FeatureCard } from '@/components/feature-card';
import { Testimonial } from '@/components/testimonial';

const EMPLOYER_URL =
  process.env.NEXT_PUBLIC_EMPLOYER_URL ?? 'https://employer-web-alpha.vercel.app';

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-[#ffffff] text-slate-900">
      <Nav />

      {/* ---------- Hero ---------- */}
      <section className="relative pt-20 pb-24 px-6 overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl -z-10">
          <div className="mt-20 h-[600px] w-full md:w-[700px] xl:w-[900px] opacity-60 blur-[60px] rounded-full bg-brand-light"></div>
        </div>

        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div className="lg:pr-16">
            <img
              src="/logo.png"
              alt="Rozora — Find Work Near You"
              className="h-14 w-auto mb-6 object-contain"
            />
            <div className="inline-flex items-center gap-2 rounded-lg bg-brand-light px-3 py-1.5 mb-6 text-xs font-semibold text-brand uppercase tracking-wider">
              Trusted workforce operations
            </div>
            <h1 className="mb-6 text-4xl md:text-5xl lg:text-6xl font-heading font-extrabold tracking-tight text-text leading-tight">
              Hire trusted staff. Fill shifts in minutes.
            </h1>
            <p className="mb-8 text-lg md:text-xl text-text-muted leading-relaxed max-w-lg">
              Rozora connects businesses with KYC-verified workers. Post a shift, get it claimed,
              verify check-ins with rotating QR + GPS + selfie, and pay out instantly — all from one
              platform.
            </p>
            <div className="flex flex-wrap items-center gap-4 mb-10">
              <a href={`${EMPLOYER_URL}/onboarding`}>
                <Button variant="primary" size="lg" className="shadow-lg shadow-brand/25">
                  Get started free
                </Button>
              </a>
              <a href="#how-it-works">
                <Button variant="outline" size="lg">
                  See how it works
                </Button>
              </a>
            </div>
            <div className="flex items-center gap-4 text-sm text-text-muted">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-success"></span>
                500+ businesses
              </span>
              <span className="w-px h-4 bg-border-subtle mx-2"></span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-success"></span>
                10K+ shifts filled
              </span>
              <span className="w-px h-4 bg-border-subtle mx-2"></span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-success"></span>
                99.8% verified check-ins
              </span>
            </div>
          </div>

          <div className="relative">
            <svg
              className="w-full h-[480px] md:h-[560px] max-w-[640px] mx-auto"
              viewBox="0 0 720 640"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect
                x="60"
                y="40"
                width="460"
                height="520"
                rx="32"
                fill="#f8fafc"
                stroke="#e2e8f0"
              />
              <rect
                x="100"
                y="90"
                width="320"
                height="200"
                rx="20"
                fill="#ffffff"
                stroke="#e2e8f0"
              />
              <rect x="100" y="320" width="150" height="90" rx="12" fill="#ccfbf1" />
              <rect x="270" y="320" width="150" height="90" rx="12" fill="#fef3c7" />
              <rect
                x="100"
                y="440"
                width="320"
                height="120"
                rx="16"
                fill="#ffffff"
                stroke="#e2e8f0"
              />
              <rect
                x="290"
                y="120"
                width="110"
                height="220"
                rx="24"
                fill="#ffffff"
                stroke="#cbd5e1"
                strokeWidth="2"
              />
              <rect x="308" y="138" width="74" height="130" rx="12" fill="#0f766e" />
              <rect x="330" y="284" width="30" height="30" rx="6" fill="#ffffff" />
              <circle cx="345" cy="299" r="2" fill="#0f766e" />
              <rect x="340" y="470" width="40" height="40" rx="10" fill="#10b981" />
              <path
                d="M356 486l-6 6-10-10"
                stroke="white"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="140" cy="180" r="16" fill="#f59e0b" opacity="60" />
              <circle cx="560" cy="460" r="20" fill="#0f766e" opacity="20" />
              <circle cx="590" cy="160" r="14" fill="#0f766e" opacity="15" />
              <g stroke="#cbd5e1" strokeWidth="1">
                <circle cx="160" cy="280" r="1.5" fill="#cbd5e1" />
                <circle cx="200" cy="280" r="1.5" fill="#cbd5e1" />
                <circle cx="240" cy="280" r="1.5" fill="#cbd5e1" />
                <circle cx="160" cy="320" r="1.5" fill="#cbd5e1" />
                <circle cx="200" cy="320" r="1.5" fill="#cbd5e1" />
                <circle cx="240" cy="320" r="1.5" fill="#cbd5e1" />
                <circle cx="420" cy="280" r="1.5" fill="#cbd5e1" />
                <circle cx="460" cy="280" r="1.5" fill="#cbd5e1" />
                <circle cx="500" cy="280" r="1.5" fill="#cbd5e1" />
                <circle cx="420" cy="320" r="1.5" fill="#cbd5e1" />
                <circle cx="460" cy="320" r="1.5" fill="#cbd5e1" />
                <circle cx="500" cy="320" r="1.5" fill="#cbd5e1" />
              </g>
            </svg>
          </div>
        </div>
      </section>
      {/* ---------- Features ---------- */}
      <section id="features" className="section bg-surface">
        <div className="mx-auto max-w-5xl text-center mb-16">
          <h2 className="mb-4 text-3xl md:text-4xl font-heading font-extrabold tracking-tight text-text">
            Everything you need to run shifts
          </h2>
          <p className="text-lg text-text-muted max-w-2xl mx-auto">
            KYC-verified staffing, fraud-proof check-ins, and instant payouts built for modern
            workforce operations.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          <FeatureCard
            id="kyc"
            title="KYC-Verified Workers"
            description="Every worker completes identity and document verification before claiming shifts, so you hire with confidence."
          />
          <FeatureCard
            id="qr"
            title="Live Rotating QR"
            description="30-second rotating QR codes per shift prevent buddy punching and unverified check-ins."
          />
          <FeatureCard
            id="gps"
            title="GPS + Selfie Check-In"
            description="Location-verified attendance with photo proof, timestamped and stored for every shift."
          />
          <FeatureCard
            id="wallet"
            title="Wallet & Instant Payouts"
            description="Top up your business wallet and release same-day payouts to workers the moment a shift ends."
          />
          <FeatureCard
            id="roster"
            title="Shift Roster & Attendance"
            description="See who's claimed, checked in, and completed in real time from one dashboard."
          />
          <FeatureCard
            id="audit"
            title="Dispute & Audit Resolution"
            description="Admin tools to review, resolve, and audit every attendance record with full traceability."
          />
        </div>
      </section>

      {/* ---------- How it works ---------- */}
      <section id="how-it-works" className="section">
        <div className="mx-auto max-w-5xl text-center mb-16">
          <h2 className="mb-4 text-3xl md:text-4xl font-heading font-extrabold tracking-tight text-text">
            From shift posted to shift done
          </h2>
          <p className="text-lg text-text-muted max-w-2xl mx-auto">
            Four simple steps to get verified staff on site and paid.
          </p>
        </div>
        <div className="grid md:grid-cols-4 gap-8">
          {[
            {
              step: '01',
              title: 'Post a shift',
              desc: 'Set the role, rate, location, date, and required skills in under a minute.',
            },
            {
              step: '02',
              title: 'Workers claim',
              desc: 'KYC-verified workers nearby see your open shift and claim it instantly.',
            },
            {
              step: '03',
              title: 'Verify check-in',
              desc: 'Workers check in with rotating QR + GPS + selfie — you see it live.',
            },
            {
              step: '04',
              title: 'Pay out',
              desc: 'Review hours and release instant payouts from your business wallet.',
            },
          ].map((step, i) => (
            <div key={step.step} className="text-center">
              <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white text-xl font-heading font-bold mb-4 ring-4 ring-brand-light">
                {step.step}
              </div>
              <h3 className="mb-2 font-heading font-semibold text-text">{step.title}</h3>
              <p className="text-sm text-text-muted leading-relaxed">{step.desc}</p>
              {i < 3 && (
                <div className="mt-8 flex justify-center">
                  <svg
                    className="h-5 w-5 text-border-subtle"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 5l7 7-7 7"
                    />
                  </svg>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Pricing ---------- */}
      <section id="pricing" className="section">
        <div className="mx-auto max-w-5xl text-center mb-16">
          <h2 className="mb-4 text-3xl md:text-4xl font-heading font-extrabold tracking-tight text-text">
            Simple, transparent pricing
          </h2>
          <p className="text-lg text-text-muted max-w-2xl mx-auto">
            No hidden fees. Pay only for the shifts you fill.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6 max-w-5xl mx-auto">
          {[
            {
              name: 'Starter',
              price: '$0',
              period: '/month',
              description: 'For small teams getting started',
              featured: false,
              items: [
                'Up to 10 shifts/month',
                'KYC-verified workers',
                'QR check-ins',
                'Basic support',
              ],
              cta: 'Get started',
              ctaVariant: 'outline',
            },
            {
              name: 'Growth',
              price: '$99',
              period: '/month',
              description: 'For scaling businesses',
              featured: true,
              items: [
                'Up to 100 shifts/month',
                'KYC-verified workers',
                'GPS + selfie check-ins',
                'Instant payouts',
                'Priority support',
              ],
              cta: 'Start free trial',
              ctaVariant: 'primary',
            },
            {
              name: 'Enterprise',
              price: 'Custom',
              period: '',
              description: 'For high-volume operations',
              featured: false,
              items: [
                'Unlimited shifts',
                'Dedicated account manager',
                'SLA-backed support',
                'Custom integrations',
                'Audit & compliance tools',
              ],
              cta: 'Contact sales',
              ctaVariant: 'outline',
            },
          ].map((plan) => (
            <div
              key={plan.name}
              className={`rounded-3xl border p-8 ${
                plan.featured
                  ? 'border-brand bg-brand/5 shadow-xl shadow-brand/10'
                  : 'border-border-subtle bg-white hover:border-brand/50 transition-colors'
              }`}
            >
              {plan.featured && (
                <div className="mx-auto mb-6 flex -top-3 h-8 w-24 items-center rounded-tl-xl rounded-tr-xl bg-brand px-4 text-xs font-bold text-white uppercase shadow-md shadow-brand/30">
                  Most popular
                </div>
              )}
              <h3 className="mb-2 text-lg font-heading font-semibold text-text">{plan.name}</h3>
              <div className="mb-6 flex items-baseline gap-1">
                <span className="text-3xl font-heading font-extrabold text-text">{plan.price}</span>
                <span className="text-sm text-text-muted">{plan.period}</span>
              </div>
              <p className="mb-8 text-sm text-text-muted">{plan.description}</p>
              <ul className="space-y-3 mb-10 text-sm text-text-muted">
                {plan.items.map((item, i) => (
                  <li key={i} className="flex items-center justify-start gap-2.5">
                    <span className="h-5 w-5 rounded-full bg-green-50 flex items-center justify-center text-[10px] font-bold text-green-700">
                      ✓
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
              <Button
                variant={plan.ctaVariant as 'primary' | 'secondary' | 'outline' | 'ghost'}
                className="w-full"
                size="lg"
              >
                {plan.cta}
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* ---------- Testimonials ---------- */}
      <section className="section bg-surface">
        <div className="mx-auto max-w-4xl text-center mb-12">
          <h2 className="mb-4 text-3xl md:text-4xl font-heading font-extrabold tracking-tight text-text">
            What teams are saying
          </h2>
          <p className="text-lg text-text-muted">Loved by operations and HR teams alike.</p>
        </div>
        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          <Testimonial
            quote="Rozora cut our shift-fill time from days to hours. The verified check-ins give us peace of mind every single day."
            name="Priya Mehta"
            role="Operations Manager"
            company="UrbanMart"
            rating={5}
          />
          <Testimonial
            quote="Finally a staffing platform that actually verifies who shows up. No more no-shows, no more disputes."
            name="Daniel Carter"
            role="Store Owner"
            company="FreshCart Grocery"
            rating={5}
          />
          <Testimonial
            quote="Getting paid the same day I finish a shift is a game changer. The app is dead simple to use."
            name="Aisha Rahman"
            role="Warehouse Associate"
            company="Rozora Worker Network"
            rating={5}
          />
        </div>
      </section>

      {/* ---------- CTA ---------- */}
      <section id="get-started" className="section relative overflow-hidden">
        <div className="absolute inset-0 bg-brand/5"></div>
        <div className="relative mx-auto max-w-3xl rounded-3xl bg-brand p-12 md:p-16 text-center text-white shadow-2xl shadow-brand/25">
          <h2 className="mb-4 text-3xl md:text-4xl font-heading font-extrabold tracking-tight">
            Ready to staff your next shift?
          </h2>
          <p className="mb-8 text-brand-light/90 text-lg max-w-xl mx-auto">
            Join 500+ businesses hiring KYC-verified workers with Rozora. Your first shift is free.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="#pricing">
              <Button
                variant="secondary"
                className="text-brand bg-white hover:bg-surface"
                size="lg"
              >
                View pricing
              </Button>
            </Link>
            <Button
              variant="secondary"
              className="bg-accent text-white hover:bg-accent-dark shadow-lg shadow-accent/30"
              size="lg"
            >
              Get started free
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
