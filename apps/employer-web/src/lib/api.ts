import { HttpClient } from '@rozora/api-client';

export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'https://rozora-api.onrender.com';

const SESSION_KEY = 'rozora_employer_session';

export interface EmployerSession {
  accessToken: string;
  refreshToken: string;
  user?: {
    id: string;
    role: string;
    phone: string;
    email?: string | null;
    fullName?: string;
    kycStatus?: string;
  };
}

export function getSession(): EmployerSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<EmployerSession>;
    if (!parsed.accessToken || !parsed.refreshToken) return null;
    return parsed as EmployerSession;
  } catch {
    return null;
  }
}

export function saveSession(session: EmployerSession): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SESSION_KEY);
}

export async function logoutEmployer(): Promise<void> {
  const session = getSession();
  clearSession();
  if (!session?.refreshToken || typeof fetch === 'undefined') return;
  void fetch(`${API_BASE}/api/v1/auth/logout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
    keepalive: true,
  }).catch(() => {
    // Local session is already cleared even if remote revocation fails
  });
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const client = new HttpClient(API_BASE);
  const session = getSession();
  if (session?.accessToken) {
    client.setToken(session.accessToken);
  }

  try {
    return await client.request<T>(path, init);
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (
      session?.refreshToken &&
      (msg.includes('401') || msg.toLowerCase().includes('unauthorized'))
    ) {
      try {
        const refreshed = await new HttpClient(API_BASE).request<EmployerSession>(
          '/api/v1/auth/refresh',
          {
            method: 'POST',
            body: JSON.stringify({ refreshToken: session.refreshToken }),
          },
        );
        saveSession(refreshed);
        client.setToken(refreshed.accessToken);
        return await client.request<T>(path, init);
      } catch {
        clearSession();
      }
    }
    throw err;
  }
}
