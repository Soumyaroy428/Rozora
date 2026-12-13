'use client';

import { ApiClientError } from '@rozora/api-client';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearAdminSession,
  fetchAdminUser,
  getAdminSession,
  logOutAdmin,
  refreshAdminTokens,
  saveAdminSession,
  type AdminSession,
  type AdminUser,
} from '../lib/admin-auth';
import { ADMIN_SESSION_EXPIRED_EVENT } from '../lib/admin-api';

type AdminAuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AdminAuthValue {
  session: AdminSession | null;
  user: AdminUser | null;
  status: AdminAuthStatus;
  adoptSession: (session: AdminSession) => void;
  signOut: () => void;
}

const AdminAuthContext = createContext<AdminAuthValue | null>(null);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [session, setSession] = useState<AdminSession | null>(null);
  const [status, setStatus] = useState<AdminAuthStatus>('loading');

  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const stored = getAdminSession();
      if (!stored) {
        if (!cancelled) setStatus('unauthenticated');
        return;
      }

      try {
        let active = stored;
        let user: AdminUser;
        try {
          user = await fetchAdminUser(active.accessToken);
        } catch (err) {
          if (!(err instanceof ApiClientError) || err.status !== 401) throw err;
          active = await refreshAdminTokens(active);
          user = await fetchAdminUser(active.accessToken);
        }

        // Never trust the role cached in localStorage; only the server's /me.
        if (user.role !== 'ADMIN') {
          clearAdminSession();
          if (!cancelled) {
            setSession(null);
            setStatus('unauthenticated');
          }
          return;
        }

        const merged: AdminSession = { ...active, user };
        saveAdminSession(merged);
        if (!cancelled) {
          setSession(merged);
          setStatus('authenticated');
        }
      } catch {
        clearAdminSession();
        if (!cancelled) {
          setSession(null);
          setStatus('unauthenticated');
        }
      }
    }

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    function handleExpired() {
      setSession(null);
      setStatus('unauthenticated');
      router.replace('/sign-in?reason=expired');
    }

    window.addEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(ADMIN_SESSION_EXPIRED_EVENT, handleExpired);
  }, [router]);

  const adoptSession = useCallback((next: AdminSession) => {
    saveAdminSession(next);
    setSession(next);
    setStatus('authenticated');
  }, []);

  const signOut = useCallback(() => {
    // Clears local storage synchronously, then revokes the refresh token
    // best-effort without blocking the UI transition.
    void logOutAdmin();
    setSession(null);
    setStatus('unauthenticated');
    router.replace('/sign-in');
  }, [router]);

  return (
    <AdminAuthContext.Provider
      value={{ session, user: session?.user ?? null, status, adoptSession, signOut }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
