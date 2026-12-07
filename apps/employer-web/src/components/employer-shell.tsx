'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getSession, logoutEmployer, type EmployerSession } from '../lib/api';

const PUBLIC_ROUTES = ['/', '/login', '/onboarding'];

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/stores', label: 'Stores & QR' },
  { href: '/wallet', label: 'Wallet' },
];

export function EmployerShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [session, setSession] = useState<EmployerSession | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isPublicRoute = PUBLIC_ROUTES.includes(pathname);

  useEffect(() => {
    if (isPublicRoute && loggingOut) {
      setLoggingOut(false);
    }
    const current = getSession();
    setSession(current);
    setSessionChecked(true);
    if (!isPublicRoute && !current && !loggingOut) {
      router.replace('/login');
    }
  }, [pathname, isPublicRoute, loggingOut, router]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (isPublicRoute) {
    return <>{children}</>;
  }

  if (!sessionChecked || !session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        {loggingOut ? 'Logging out...' : 'Redirecting to Employer Sign In...'}
      </div>
    );
  }

  function handleLogout() {
    setLoggingOut(true);
    void logoutEmployer();
    setSession(null);
    router.replace('/');
  }

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <aside
        aria-label="Employer navigation"
        className="hidden border-r border-slate-200 bg-white md:flex md:w-56 md:shrink-0 md:flex-col"
      >
        <div className="border-b border-slate-200 px-5 py-4">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo.png" alt="Rozora" className="h-9 w-auto object-contain" />
            <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-teal-800 uppercase">
              Employer
            </span>
          </Link>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-2 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                  active
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Toggle navigation"
              aria-expanded={mobileOpen}
              aria-controls="mobile-employer-nav"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded-md border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700 md:hidden"
            >
              {mobileOpen ? 'Close' : 'Menu'}
            </button>
            <Link href="/" className="flex items-center gap-1.5 md:hidden">
              <img src="/logo.png" alt="Rozora Employer" className="h-8 w-auto object-contain" />
            </Link>
          </div>
          <div className="flex items-center gap-3 text-sm">
            {session ? (
              <>
                <span className="hidden text-xs font-medium text-slate-600 sm:inline">
                  {session.user?.fullName ?? session.user?.phone ?? 'Signed in'}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="cursor-pointer rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-600 disabled:opacity-50"
                >
                  {loggingOut ? 'Logging out...' : 'Logout'}
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className="rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                Sign In
              </Link>
            )}
          </div>
        </header>

        {mobileOpen && (
          <nav
            id="mobile-employer-nav"
            aria-label="Mobile navigation"
            className="border-b border-slate-200 bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`rounded-md px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-teal-700 ${
                      active
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}

        <div className="flex-1">{children}</div>
        <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500">
          Rozora Employer Portal • Hyperlocal Shift &amp; Escrow Operations
        </footer>
      </div>
    </div>
  );
}
