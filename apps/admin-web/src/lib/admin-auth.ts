import { ApiClientError, HttpClient } from '@rozora/api-client';
import { ADMIN_API_BASE } from './env';

const SESSION_KEY = 'rozora_admin_session';

export interface AdminUser {
  id: string;
  role: string;
  phone: string;
  email?: string | null;
  fullName?: string;
  kycStatus?: string;
}

export interface AdminSession {
  accessToken: string;
  refreshToken: string;
  user?: AdminUser;
}

export interface AdminLoginResult {
  session: AdminSession;
  user: AdminUser;
}

/** The signed-in account does not have the backend-enforced ADMIN role. */
export class AdminAccessDeniedError extends Error {
  constructor(readonly role?: string) {
    super('This account does not have admin access.');
    this.name = 'AdminAccessDeniedError';
  }
}

export function getAdminSession(): AdminSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminSession>;
    if (!parsed.accessToken || !parsed.refreshToken) return null;
    return parsed as AdminSession;
  } catch {
    return null;
  }
}

export function saveAdminSession(session: AdminSession): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearAdminSession(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SESSION_KEY);
}

/**
 * Requests an OTP through the verified public auth route.
 *
 * Backend reality (`packages/validators` + `OtpService`): the public OTP schema
 * only permits WORKER/EMPLOYER; ADMIN is explicitly rejected and ADMIN accounts
 * cannot self-register. For an existing admin phone the requested role is
 * ignored at verify time — the role stored on the user (ADMIN) wins. Unknown
 * phones would become WORKER accounts and are denied by the admin checks below.
 * Email works the same way for accounts with a linked email.
 */
export async function requestAdminOtp(
  phone: string,
): Promise<{ otpSent: boolean; retryAfterSeconds: number }> {
  return new HttpClient(ADMIN_API_BASE).request('/api/v1/auth/otp/send', {
    method: 'POST',
    body: JSON.stringify({ phone, role: 'WORKER' }),
  });
}

export async function requestAdminEmailOtp(
  email: string,
): Promise<{ otpSent: boolean; retryAfterSeconds: number }> {
  return new HttpClient(ADMIN_API_BASE).request('/api/v1/auth/otp/send', {
    method: 'POST',
    body: JSON.stringify({ email, role: 'WORKER' }),
  });
}

export async function fetchAdminUser(accessToken: string): Promise<AdminUser> {
  const client = new HttpClient(ADMIN_API_BASE);
  client.setToken(accessToken);
  const res = await client.request<{ user: AdminUser | null }>('/api/v1/me');
  if (!res.user) {
    throw new AdminAccessDeniedError();
  }
  return res.user;
}

/** Backend-enforced proof: `/api/v1/admin/ping` requires the ADMIN role. */
async function assertAdminApiAccess(accessToken: string): Promise<void> {
  const client = new HttpClient(ADMIN_API_BASE);
  client.setToken(accessToken);
  await client.request<{ pong: boolean; adminId: string }>('/api/v1/admin/ping');
}

async function revokeAdminRefreshToken(refreshToken: string): Promise<void> {
  try {
    await fetch(`${ADMIN_API_BASE}/api/v1/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
      keepalive: true,
    });
  } catch {
    // Local session is already cleared even if remote revocation fails.
  }
}

/**
 * Verifies the OTP, then checks the server-confirmed identity and the
 * ADMIN-only endpoint. A non-admin session is revoked and never stored.
 */
export async function signInAdmin(
  destination: { phone: string } | { email: string },
  otp: string,
): Promise<AdminLoginResult> {
  const session = await new HttpClient(ADMIN_API_BASE).request<AdminSession>(
    '/api/v1/auth/otp/verify',
    {
      method: 'POST',
      body: JSON.stringify({ ...destination, otp }),
    },
  );

  try {
    const user = await fetchAdminUser(session.accessToken);
    if (user.role !== 'ADMIN') {
      throw new AdminAccessDeniedError(user.role);
    }
    await assertAdminApiAccess(session.accessToken);
    const merged: AdminSession = { ...session, user };
    saveAdminSession(merged);
    return { session: merged, user };
  } catch (err) {
    if (
      err instanceof AdminAccessDeniedError ||
      (err instanceof ApiClientError && err.status === 403)
    ) {
      await revokeAdminRefreshToken(session.refreshToken);
      throw err instanceof AdminAccessDeniedError ? err : new AdminAccessDeniedError();
    }
    throw err;
  }
}

export async function refreshAdminTokens(session: AdminSession): Promise<AdminSession> {
  const refreshed = await new HttpClient(ADMIN_API_BASE).request<AdminSession>(
    '/api/v1/auth/refresh',
    {
      method: 'POST',
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    },
  );
  const merged: AdminSession = { ...refreshed, user: refreshed.user ?? session.user };
  saveAdminSession(merged);
  return merged;
}

export async function logOutAdmin(): Promise<void> {
  const session = getAdminSession();
  clearAdminSession();
  if (session?.refreshToken) {
    await revokeAdminRefreshToken(session.refreshToken);
  }
}
