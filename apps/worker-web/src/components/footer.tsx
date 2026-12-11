'use client';

import type { MobilePlatform } from './download-dialog';
import { AndroidIcon, AppleIcon } from './header';

const EMPLOYER_URL =
  process.env.NEXT_PUBLIC_EMPLOYER_URL ?? 'https://employer-web-alpha.vercel.app';

interface FooterProps {
  onOpenDownload: (platform: MobilePlatform) => void;
}

export function Footer({ onOpenDownload }: FooterProps) {
  return (
    <footer id="contact" className="border-t border-rw-border bg-rw-surface py-12 text-rw-muted">
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand summary */}
          <div>
            <a href="#home" className="inline-flex items-center" aria-label="Back to top">
              <img
                src="/logo.png"
                alt="Rozora — Find Work Near You"
                width={140}
                height={40}
                loading="lazy"
                className="h-9 w-auto object-contain"
              />
            </a>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-rw-muted">
              Flexible shift opportunities and UPI payouts for verified workers and students — run
              exclusively through the Rozora Worker mobile app.
            </p>
          </div>

          {/* Explore sections */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-rw-indigo">
              Explore
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-rw-ink">
              <li>
                <a href="#about" className="hover:text-rw-coral">
                  About Us
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-rw-coral">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#opportunities" className="hover:text-rw-coral">
                  Opportunities for Workers
                </a>
              </li>
              <li>
                <a href="#matching" className="hover:text-rw-coral">
                  Smart Matching
                </a>
              </li>
            </ul>
          </div>

          {/* Portals & App */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-rw-indigo">
              Apps &amp; Portals
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-rw-ink">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenDownload('android')}
                  className="inline-flex items-center gap-2 font-medium hover:text-rw-coral"
                >
                  <AndroidIcon />
                  Download Android App
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenDownload('ios')}
                  className="inline-flex items-center gap-2 font-medium hover:text-rw-coral"
                >
                  <AppleIcon />
                  Download iOS App
                </button>
              </li>
              <li>
                <a
                  href={EMPLOYER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-semibold text-rw-indigo hover:text-rw-coral"
                >
                  Employer Portal
                  <span aria-hidden="true">→</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Support & Legal */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-rw-indigo">
              Info &amp; Support
            </h3>
            <ul className="mt-3 space-y-2 text-sm text-rw-ink">
              <li>
                <a href="#employers" className="hover:text-rw-coral">
                  Smart Hiring for Employers
                </a>
              </li>
              <li>
                <a href="#download" className="hover:text-rw-coral">
                  Privacy &amp; KYC Policy
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-rw-coral">
                  Terms &amp; Escrow Rules
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/Soumyaroy428/Rozora.git"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-rw-coral"
                >
                  Contact &amp; GitHub
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-rw-border pt-6 text-xs text-rw-muted sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Rozora. Worker panel available on Android &amp; iOS.</p>
          <div className="flex items-center gap-4">
            <a
              href={EMPLOYER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-rw-indigo hover:text-rw-coral"
            >
              Employer Portal
            </a>
            <span aria-hidden="true" className="text-rw-border">
              |
            </span>
            <a
              href="https://github.com/Soumyaroy428/Rozora.git"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-rw-ink"
            >
              GitHub
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
