import { ApiClientError } from '@rozora/api-client';
import { AdminSessionExpiredError, AdminSessionMissingError } from './admin-api';

/**
 * Classified admin request error (CP-84).
 *
 * The backend distinguishes the cases with machine-readable codes
 * (`server/api/src/lib/response.ts`):
 * - `401 UNAUTHORIZED` — session missing/expired (refresh already attempted)
 * - `403 FORBIDDEN`    — authenticated but the ADMIN role check failed
 * - `404 NOT_FOUND`    — the HTTP route is not registered yet
 *
 * Only `session` errors redirect to sign-in; a `permission` error must never be
 * treated as an expiry, and an `unavailable` route must never be reported as a
 * successful action.
 */
export type AdminErrorKind = 'session' | 'permission' | 'unavailable' | 'rate-limit' | 'error';

export interface AdminErrorInfo {
  kind: AdminErrorKind;
  message: string;
}

export function describeAdminError(err: unknown, fallback: string): AdminErrorInfo {
  if (err instanceof AdminSessionExpiredError || err instanceof AdminSessionMissingError) {
    return { kind: 'session', message: err.message };
  }

  if (err instanceof ApiClientError) {
    if (err.status === 401) {
      return {
        kind: 'session',
        message: 'Your admin session is no longer valid. Sign in again to continue.',
      };
    }
    if (err.status === 403 || err.code === 'FORBIDDEN') {
      return {
        kind: 'permission',
        message:
          'The server denied this action (403 FORBIDDEN). The verified account role does not include this permission. Nothing was changed.',
      };
    }
    if (err.code === 'NOT_FOUND' || err.status === 404) {
      return {
        kind: 'unavailable',
        message:
          'This action is not available yet — the backend route is not registered. Nothing was changed.',
      };
    }
    if (err.code === 'RATE_LIMITED') {
      return { kind: 'rate-limit', message: err.message };
    }
    return { kind: 'error', message: err.message };
  }

  if (err instanceof Error) {
    return { kind: 'error', message: err.message };
  }

  return { kind: 'error', message: fallback };
}
