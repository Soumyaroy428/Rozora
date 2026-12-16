import * as SecureStore from 'expo-secure-store';
import { ApiClientError, HttpClient } from '@rozora/api-client';

/**
 * Secure session storage + lifecycle (CP-54 handoff, hardened in CP-55).
 *
 * Tokens are only ever kept in `expo-secure-store` — never AsyncStorage/MMKV.
 * Backend contract (verified in `server/api`):
 * - Access token: RS256 JWT, 15-minute TTL (`SessionService.signAccessToken`).
 * - Refresh token: rotating, 30-day TTL, single-use per family. Replaying an
 *   already-rotated refresh token revokes the entire session family
 *   server-side, so refresh must be single-flight (one in-flight promise) and
 *   the rotated pair must be persisted immediately.
 * - `POST /api/v1/auth/refresh` `{ refreshToken }` -> new token pair.
 *   Errors: 401 `INVALID_REFRESH_TOKEN` / `REFRESH_TOKEN_REUSE_DETECTED`,
 *   403 `ACCOUNT_SUSPENDED`.
 * - `POST /api/v1/auth/logout` `{ refreshToken }` -> `{ loggedOut: true }`.
 */
export const ACCESS_TOKEN_KEY = 'rozora_access_token';
export const REFRESH_TOKEN_KEY = 'rozora_refresh_token';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export interface SessionUser {
  id: string;
  phone: string;
  email?: string | null;
  role: string;
  kycStatus: string;
  fullName?: string;
}

export async function saveSessionTokens(tokens: SessionTokens): Promise<void> {
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, tokens.accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, tokens.refreshToken);
}

export async function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export async function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

export async function getStoredSessionTokens(): Promise<SessionTokens | null> {
  const [accessToken, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY),
  ]);
  if (!accessToken || !refreshToken) return null;
  return { accessToken, refreshToken };
}

export async function clearSessionTokens(): Promise<void> {
  await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
  await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
}

let refreshInFlight: Promise<SessionTokens | null> | null = null;

/**
 * Exchange the stored refresh token for a new pair and persist it before
 * returning. Single-flight: concurrent callers share one network request so a
 * rotated token is never replayed. Returns null when no refresh token exists,
 * the token is invalid/revoked/suspended, or the network call fails.
 */
export function refreshSession(): Promise<SessionTokens | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const refreshToken = await getRefreshToken();
        if (!refreshToken) return null;
        const http = new HttpClient(API_BASE);
        const tokens = await http.request<SessionTokens>('/api/v1/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({ refreshToken }),
        });
        await saveSessionTokens(tokens);
        return tokens;
      } catch {
        return null;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

/**
 * Validate the current session against the backend (`GET /api/v1/me`).
 * On 401 (expired access token) refreshes once and retries; if the refresh
 * pair is dead/revoked, clears local storage and returns null so the caller
 * can route to sign-in. A network failure is treated as "unknown": the stored
 * tokens are kept (session NOT cleared) and null is returned with
 * `networkError: true` so callers can show a retry state instead of logging
 * the user out on a transient failure.
 */
export async function restoreSession(
  http: HttpClient,
): Promise<{ user: SessionUser | null; networkError: boolean }> {
  const stored = await getStoredSessionTokens();
  if (!stored) return { user: null, networkError: false };

  async function fetchMe(token: string): Promise<SessionUser> {
    http.setToken(token);
    const res = await http.request<{ user: SessionUser }>('/api/v1/me');
    // D12 hardening: a non-WORKER session must never enter the worker shell.
    if (res.user?.role && res.user.role !== 'WORKER') {
      await clearSessionTokens();
      throw new ApiClientError(403, 'FORBIDDEN', 'This account is not a worker account');
    }
    return res.user;
  }

  try {
    const user = await fetchMe(stored.accessToken);
    return { user, networkError: false };
  } catch (err) {
    if (err instanceof ApiClientError) {
      if (err.status !== 401) return { user: null, networkError: true };
      const refreshed = await refreshSession();
      if (!refreshed) {
        await clearSessionTokens();
        return { user: null, networkError: false };
      }
      try {
        const user = await fetchMe(refreshed.accessToken);
        return { user, networkError: false };
      } catch (retryErr) {
        if (retryErr instanceof ApiClientError && retryErr.status === 401) {
          await clearSessionTokens();
          return { user: null, networkError: false };
        }
        return { user: null, networkError: true };
      }
    }
    // Non-API error (network/DNS/timeout): keep tokens, report retryable state.
    return { user: null, networkError: true };
  }
}

/**
 * Server-first logout: revoke the refresh-token family via
 * `POST /api/v1/auth/logout`, then always clear local tokens. Local storage is
 * cleared even if the server call fails (offline logout must still work).
 */
export async function logoutSession(http: HttpClient): Promise<void> {
  try {
    const refreshToken = await getRefreshToken();
    if (refreshToken) {
      await http.request('/api/v1/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ refreshToken }),
      });
    }
  } catch {
    // Ignore: offline/revoked already — local clear below is authoritative.
  } finally {
    http.setToken(null);
    await clearSessionTokens();
  }
}
