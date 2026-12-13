'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAdminAuth } from './admin-auth-provider';

const ADMIN_NAV_ITEMS = [
  { href: '/', label: 'KYC Queue' },
  { href: '/disputes', label: 'Disputes' },
  { href: '/permissions', label: 'Access Matrix' },
  { href: '/status', label: 'System Status' },
];

const PUBLIC_PATHS = ['/sign-in', '/status'];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { status, user, signOut } = useAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (pathname === '/sign-in') {
    return <>{children}</>;
  }

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6">
        <p className="text-sm font-semibold text-slate-600" role="status">
          Checking admin session…
        </p>
      </div>
    );
  }

  const signedIn = status === 'authenticated';
  const publicPage = PUBLIC_PATHS.includes(pathname);

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <aside
        aria-label="Admin navigation"
        className="hidden border-r border-slate-200 bg-white md:flex md:w-56 md:shrink-0 md:flex-col"
      >
        <div className="border-b border-slate-200 px-5 py-4">
          <Link href="/" className="text-base font-extrabold tracking-tight text-teal-800">
            ROZORA ADMIN
          </Link>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {ADMIN_NAV_ITEMS.map((item) => {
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
        <div className="border-t border-slate-200 p-4">
          {signedIn ? (
            <div className="grid gap-2">
              <div className="text-xs text-slate-500">
                Signed in
                <div className="truncate font-semibold text-slate-900">
                  {user?.fullName ?? user?.phone ?? 'Admin'}
                </div>
                <div className="font-mono text-[11px] text-slate-400">{user?.phone}</div>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                Sign out
              </button>
            </div>
          ) : (
            <Link
              href="/sign-in"
              className="block rounded-md bg-teal-700 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              Admin sign in
            </Link>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
          <button
            type="button"
            aria-label="Toggle admin navigation"
            aria-expanded={mobileOpen}
            aria-controls="mobile-admin-nav"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-md border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            {mobileOpen ? 'Close' : 'Menu'}
          </button>
          <Link href="/" className="text-base font-extrabold tracking-tight text-teal-800">
            ROZORA ADMIN
          </Link>
          {signedIn ? (
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              Sign out
            </button>
          ) : (
            <Link
              href="/sign-in"
              className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              Sign in
            </Link>
          )}
        </header>

        {mobileOpen && (
          <nav
            id="mobile-admin-nav"
            aria-label="Mobile admin navigation"
            className="border-b border-slate-200 bg-white px-4 py-3 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {ADMIN_NAV_ITEMS.map((item) => {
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

        <div className="flex-1">
          {signedIn || publicPage ? (
            children
          ) : (
            <main className="mx-auto max-w-md px-6 py-16">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h1 className="text-lg font-bold text-slate-900">Admin sign-in required</h1>
                <p className="mt-2 text-sm text-slate-600">
                  This console requires a session whose role is confirmed as ADMIN by Rozora&apos;s
                  server. Sign in with a provisioned admin account to continue.
                </p>
                <Link
                  href="/sign-in"
                  className="mt-4 inline-flex items-center justify-center rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700 focus:ring-offset-2"
                >
                  Go to admin sign in
                </Link>
              </div>
            </main>
          )}
        </div>
        <footer className="border-t border-slate-200 bg-white px-6 py-4 text-xs text-slate-500">
          Rozora Ops &amp; Trust Console
        </footer>
      </div>
    </div>
  );
}
