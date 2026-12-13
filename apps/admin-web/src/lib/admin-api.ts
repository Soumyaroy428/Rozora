import { ApiClientError, HttpClient } from '@rozora/api-client';
import {
  clearAdminSession,
  getAdminSession,
  refreshAdminTokens,
  type AdminSession,
} from './admin-auth';
import { ADMIN_API_BASE } from './env';

/** Emitted when refresh fails; the auth provider redirects to sign-in. */
export const ADMIN_SESSION_EXPIRED_EVENT = 'rozora-admin-session-expired';

export class AdminSessionExpiredError extends Error {
  constructor() {
    super('Your admin session expired. Sign in again to continue.');
    this.name = 'AdminSessionExpiredError';
  }
}

export class AdminSessionMissingError extends Error {
  constructor() {
    super('Admin sign-in is required.');
    this.name = 'AdminSessionMissingError';
  }
}

function expireAdminSession(): void {
  clearAdminSession();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(ADMIN_SESSION_EXPIRED_EVENT));
  }
}

/**
 * Authenticated admin request with one refresh-and-retry on 401.
 *
 * Only 401 means an expired/invalid session. 403 stays a permission error for
 * CP-84 and is never treated as an expiry.
 */
export async function adminRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = getAdminSession();
  if (!session) {
    throw new AdminSessionMissingError();
  }

  const client = new HttpClient(ADMIN_API_BASE);
  client.setToken(session.accessToken);

  try {
    return await client.request<T>(path, init);
  } catch (err) {
    if (!(err instanceof ApiClientError) || err.status !== 401) {
      throw err;
    }

    let refreshed: AdminSession;
    try {
      refreshed = await refreshAdminTokens(session);
    } catch {
      expireAdminSession();
      throw new AdminSessionExpiredError();
    }

    client.setToken(refreshed.accessToken);
    try {
      return await client.request<T>(path, init);
    } catch (retryErr) {
      if (retryErr instanceof ApiClientError && retryErr.status === 401) {
        expireAdminSession();
        throw new AdminSessionExpiredError();
      }
      throw retryErr;
    }
  }
}
