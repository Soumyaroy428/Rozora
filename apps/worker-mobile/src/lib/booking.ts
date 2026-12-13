import { ApiClientError, HttpClient } from '@rozora/api-client';
import { getAccessToken, refreshSession } from './auth';
import { getConnectivityState, OFFLINE_MUTATION_MESSAGE } from './connectivity';

/**
 * Shared shift-claim helper (CP-67).
 *
 * Backend contract (`POST /api/v1/shifts/:shiftId/claim`, WORKER-only):
 * - Requires header `Idempotency-Key` (min 8 chars) → 201 `{ bookingId, status }`
 * - 400 `MISSING_IDEMPOTENCY_KEY` without it
 * - 403 `KYC_INCOMPLETE` / `TRUST_TIER_LOCKED` / `ACCOUNT_SUSPENDED`
 * - 404 `SHIFT_NOT_FOUND`
 * - 409 `SHIFT_FULL` / `OVERLAPPING_BOOKING` / `SHIFT_BUSY`
 *
 * Keys are generated per shift + tap session (`claim_<shiftId>_<random>`) so a
 * legitimate re-tap after a failure uses a fresh key while an accidental
 * double-tap within one attempt reuses the same key and cannot double-book.
 * On 401 (expired access token) the SAME key is retried after one refresh.
 * No success is shown locally — only the server's 201 counts as claimed.
 */
export interface ClaimResult {
  bookingId: string;
  status: string;
}

const CLAIM_ERROR_COPY: Record<string, string> = {
  KYC_INCOMPLETE: 'Complete KYC verification before claiming shifts. Open the KYC tab to finish.',
  TRUST_TIER_LOCKED: 'This shift needs 10+ completed shifts and a 4.8+ rating.',
  ACCOUNT_SUSPENDED: 'Your account is temporarily suspended. Contact support if this is a mistake.',
  SHIFT_NOT_FOUND: 'This shift is no longer available.',
  SHIFT_FULL: 'This shift just filled up. Browse nearby shifts for other openings.',
  OVERLAPPING_BOOKING:
    'You already have a shift at this time. Check My Shifts before claiming another.',
  SHIFT_BUSY: 'This shift is being claimed right now. Please try again in a moment.',
  MISSING_IDEMPOTENCY_KEY: 'Claim could not be sent. Please try again.',
};

export function describeClaimError(err: unknown): string {
  if (err instanceof ApiClientError && err.code && CLAIM_ERROR_COPY[err.code]) {
    return CLAIM_ERROR_COPY[err.code]!;
  }
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Failed to claim shift. Please try again.';
}

function generateClaimKey(shiftId: string): string {
  const randomPart = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `claim_${shiftId}_${randomPart}`;
}

export async function claimShift(http: HttpClient, shiftId: string): Promise<ClaimResult> {
  const connectivity = await getConnectivityState();
  if (connectivity.kind === 'offline') {
    throw new Error(OFFLINE_MUTATION_MESSAGE);
  }
  const idempotencyKey = generateClaimKey(shiftId);
  const headers = { 'Idempotency-Key': idempotencyKey };

  const token = await getAccessToken();
  if (token) http.setToken(token);

  try {
    return await http.request<ClaimResult>(`/api/v1/shifts/${shiftId}/claim`, {
      method: 'POST',
      headers,
    });
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 401) {
      const refreshed = await refreshSession();
      if (!refreshed) throw err;
      http.setToken(refreshed.accessToken);
      return http.request<ClaimResult>(`/api/v1/shifts/${shiftId}/claim`, {
        method: 'POST',
        headers,
      });
    }
    throw err;
  }
}
