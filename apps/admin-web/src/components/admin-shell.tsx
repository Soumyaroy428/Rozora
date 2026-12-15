'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useAdminAuth } from './admin-auth-provider';
import { AdminBreadcrumbs } from './admin-breadcrumbs';
import { AdminUserMenu } from './admin-user-menu';
import { Badge } from './ui/primitives';
import { ADMIN_BRAND, ADMIN_NAV_ITEMS, initialsFor, isNavItemActive } from '../lib/navigation';

function NavIcon({ href }: { href: string }) {
  const className = 'h-4 w-4 shrink-0';
  if (href === '/dashboard') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <rect
          x="3.5"
          y="3.5"
          width="7"
          height="7"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <rect
          x="13.5"
          y="3.5"
          width="7"
          height="7"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <rect
          x="3.5"
          y="13.5"
          width="7"
          height="7"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.6"
        />
        <rect
          x="13.5"
          y="13.5"
          width="7"
          height="7"
          rx="1.5"
          stroke="currentColor"
          strokeWidth="1.6"
        />
      </svg>
    );
  }
  if (href === '/live') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <circle cx="12" cy="12" r="2" fill="currentColor" />
        <path
          d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (href === '/map') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M12 21s6.5-5.4 6.5-11a6.5 6.5 0 1 0-13 0c0 5.6 6.5 11 6.5 11Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="10" r="2.3" stroke="currentColor" strokeWidth="1.6" />
      </svg>
    );
  }
  if (href === '/workers') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <circle cx="9" cy="8" r="3.2" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M3.5 20c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M16 5.5a3 3 0 0 1 0 5.8M17.5 15.2c1.9.5 3 2.1 3.5 4.8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (href === '/shifts') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <rect x="3.5" y="5" width="17" height="15" rx="2" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M3.5 10h17M8 3v4M16 3v4"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (href === '/attendance') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M12 7.5V12l3 2"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (href === '/employers') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M4 21V7.5L12 3l8 4.5V21M9 21v-6h6v6M8 10h.01M12 10h.01M16 10h.01M8 13.5h.01M12 13.5h.01M16 13.5h.01"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (href === '/') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (href === '/payments') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <rect x="3" y="6" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
        <path d="M3 10h18" stroke="currentColor" strokeWidth="1.6" />
        <path d="M7 15h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (href === '/ledger') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21V3z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M9 8h6M9 12h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (href === '/reconciliation') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M12 3v3M12 6H5m7 0h7M5 6l-2.5 6a3.5 3.5 0 0 0 5 0L5 6zm14 0l-2.5 6a3.5 3.5 0 0 0 5 0L19 6zM12 6v12m0 0H7m5 0h5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (href === '/refunds') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M4 10a8 8 0 1 1-.5 5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M3.5 4v6h6"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (href === '/risk') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M12 8v4m0 3.5v.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }
  if (href === '/audit') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <rect x="5" y="3" width="14" height="18" rx="2" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M9 8h6M9 12h6M9 16h4"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (href === '/notifications') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 3h-15L6 16z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M10.5 21a1.8 1.8 0 0 0 3 0"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (href === '/settings') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (href === '/admin-users') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <circle cx="9" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.6" />
        <path
          d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.2a3.5 3.5 0 0 1 0 6.1M21 20c0-3-1.8-5.4-4.4-5.8"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (href === '/disputes') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M12 3v18M5 7h14M7 7l-3 6a3 3 0 0 0 6 0L7 7Zm10 0-3 6a3 3 0 0 0 6 0l-3-6Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (href === '/permissions') {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
        <path
          d="M12 3 4.5 6v5.5c0 4.4 3.2 8.4 7.5 9.5 4.3-1.1 7.5-5.1 7.5-9.5V6L12 3Z"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="m9 12 2 2 4-4"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M4 17h2l2-5 2 8 3-14 2 9 2-4h3"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function NavLink({
  href,
  label,
  onNavigate,
}: {
  href: string;
  label: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = isNavItemActive(pathname, href);
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-teal-700 ${
        active
          ? 'bg-teal-700 text-white shadow-sm'
          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      <NavIcon href={href} />
      {label}
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex flex-col gap-1">
      {ADMIN_NAV_ITEMS.map((item) => (
        <NavLink key={item.href} href={item.href} label={item.label} onNavigate={onNavigate} />
      ))}
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { status, user, signOut } = useAdminAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  function closeDrawer() {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  }

  useEffect(() => {
    if (!drawerOpen) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeDrawer();
        return;
      }
      if (event.key !== 'Tab' || !drawerRef.current) return;

      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  useEffect(() => {
    if (drawerOpen) {
      wasOpenRef.current = true;
      return;
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      menuButtonRef.current?.focus();
    }
  }, [drawerOpen, pathname]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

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
  const publicPage = pathname === '/status';
  const displayName = user?.fullName ?? user?.phone ?? 'Admin';

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside
        aria-label="Admin navigation"
        className="hidden border-r border-slate-200 bg-white lg:flex lg:w-64 lg:shrink-0 lg:flex-col"
      >
        <div className="flex h-16 items-center border-b border-slate-200 px-5">
          <Link
            href="/"
            className="text-base font-extrabold tracking-tight text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            {ADMIN_BRAND}
          </Link>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto p-3">
          <p className="px-3 pt-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Operations
          </p>
          <NavLinks />
        </nav>

        <div className="border-t border-slate-200 p-4">
          {signedIn ? (
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white"
                >
                  {initialsFor(user?.fullName, user?.phone)}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-slate-900">{displayName}</div>
                  <div className="truncate font-mono text-[11px] text-slate-500">{user?.phone}</div>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <Badge tone="success">ADMIN</Badge>
                <button
                  type="button"
                  onClick={signOut}
                  className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  Sign out
                </button>
              </div>
            </div>
          ) : (
            <Link
              href="/sign-in"
              className="block rounded-md bg-teal-700 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              Admin sign in
            </Link>
          )}
          <p className="mt-3 text-[11px] text-slate-500">Rozora Ops &amp; Trust Console</p>
        </div>
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            onClick={closeDrawer}
            className="absolute inset-0 cursor-default bg-slate-900/40"
          />
          <div
            id="admin-mobile-nav"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl"
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
              <Link
                href="/"
                onClick={() => setDrawerOpen(false)}
                className="text-base font-extrabold tracking-tight text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {ADMIN_BRAND}
              </Link>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={closeDrawer}
                aria-label="Close navigation"
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                Close
              </button>
            </div>

            <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto p-3">
              <p className="px-3 pt-2 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Operations
              </p>
              <NavLinks onNavigate={() => setDrawerOpen(false)} />
            </nav>

            <div className="border-t border-slate-200 p-4">
              {signedIn ? (
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white"
                  >
                    {initialsFor(user?.fullName, user?.phone)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {displayName}
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-500">
                      {user?.phone}
                    </div>
                  </div>
                  <Badge tone="success">ADMIN</Badge>
                </div>
              ) : (
                <Link
                  href="/sign-in"
                  onClick={() => setDrawerOpen(false)}
                  className="block rounded-md bg-teal-700 px-3 py-2 text-center text-sm font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  Admin sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            ref={menuButtonRef}
            type="button"
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            aria-controls="admin-mobile-nav"
            onClick={() => setDrawerOpen(true)}
            className="rounded-md border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700 lg:hidden"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-4 w-4">
              <path
                d="M4 7h16M4 12h16M4 17h16"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <div className="min-w-0 flex-1">
            <AdminBreadcrumbs />
          </div>

          {signedIn ? (
            <AdminUserMenu />
          ) : (
            <Link
              href="/sign-in"
              className="rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              Admin sign in
            </Link>
          )}
        </header>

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
