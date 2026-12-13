'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useAdminAuth } from './admin-auth-provider';
import { Badge } from './ui/primitives';
import { initialsFor } from '../lib/navigation';

/**
 * Header account menu (CP-85): avatar trigger with an accessible dropdown for
 * account details, secondary links and sign-out. Outside click and Escape close
 * it, and focus returns to the trigger.
 */
export function AdminUserMenu() {
  const { user, signOut } = useAdminAuth();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const displayName = user.fullName ?? user.phone;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="admin-user-menu"
        onClick={() => setOpen((previous) => !previous)}
        className="flex items-center gap-2 rounded-full border border-slate-200 bg-white p-1 pr-2 text-left hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-700 sm:pr-3"
      >
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white"
        >
          {initialsFor(user.fullName, user.phone)}
        </span>
        <span className="hidden min-w-0 sm:block">
          <span className="block max-w-[10rem] truncate text-xs font-semibold text-slate-900">
            {displayName}
          </span>
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-teal-700">
            {user.role}
          </span>
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={`h-3.5 w-3.5 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path
            d="m5 8 5 5 5-5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          id="admin-user-menu"
          role="menu"
          aria-label="Account menu"
          className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
        >
          <div className="border-b border-slate-100 px-4 py-3">
            <div className="truncate text-sm font-bold text-slate-900">{displayName}</div>
            <div className="truncate font-mono text-[11px] text-slate-500">{user.phone}</div>
            <div className="mt-2">
              <Badge tone="success">ADMIN · server-confirmed</Badge>
            </div>
          </div>

          <div className="p-1.5">
            <Link
              href="/permissions"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
            >
              Access Matrix
            </Link>
            <Link
              href="/status"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none"
            >
              System Status
            </Link>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                signOut();
              }}
              className="mt-1 block w-full rounded-md px-3 py-2 text-left text-sm font-semibold text-red-700 hover:bg-red-50 focus:bg-red-50 focus:outline-none"
            >
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
