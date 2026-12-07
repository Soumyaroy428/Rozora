'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { LandingButton } from './button';

const links = [
  { name: 'Features', href: '#features' },
  { name: 'How it works', href: '#how-it-works' },
  { name: 'Pricing', href: '#pricing' },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav
      className={`fixed z-50 top-0 left-0 right-0 border-b border-border-subtle bg-white/90 backdrop-blur-md transition-colors ${
        scrolled ? 'shadow-sm' : ''
      }`}
    >
      <div className="mx-auto max-w-7xl px-6 py-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white font-heading font-bold text-sm shadow-lg shadow-brand/30">
              R
            </div>
            <span className="font-heading font-bold text-lg tracking-tight text-text">Rozora</span>
          </Link>

          <div className="hidden md:flex items-center gap-8 text-sm font-medium">
            {links.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="transition-colors hover:text-brand"
                onClick={() => setOpen(false)}
              >
                {link.name}
              </Link>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <Link href="/login" className="hidden sm:inline">
              <LandingButton variant="ghost" size="sm">
                Sign in
              </LandingButton>
            </Link>
            <Link href="/login?mode=register">
              <LandingButton variant="primary" size="sm">
                Get started
              </LandingButton>
            </Link>
            <button
              type="button"
              className="md:hidden p-2 text-text"
              aria-label="Open menu"
              onClick={() => setOpen((prev) => !prev)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-6 w-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                {open ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="md:hidden border-t border-border-subtle bg-white">
          <div className="px-6 py-6 space-y-4">
            {links.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className="block text-sm font-medium text-text hover:text-brand py-2"
                onClick={() => setOpen(false)}
              >
                {link.name}
              </Link>
            ))}
            <div className="grid grid-cols-2 gap-4 pt-2">
              <Link
                href="/login"
                onClick={() => setOpen(false)}
                className="px-4 py-3 text-sm font-medium text-text border border-border-subtle rounded-xl hover:bg-surface text-center"
              >
                Sign in
              </Link>
              <Link
                href="/login?mode=register"
                onClick={() => setOpen(false)}
                className="px-4 py-3 text-sm font-medium text-white bg-brand rounded-xl hover:bg-brand-dark text-center"
              >
                Get started
              </Link>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
