import { ApiClientError, HttpClient } from '@rozora/api-client';
import { getAccessToken, refreshSession } from './auth';
import { getConnectivityState, OFFLINE_MUTATION_MESSAGE } from './connectivity';

/**
 * Shared booking-cancel helper (CP-69).
 *
 * Backend contract (`POST /api/v1/bookings/:bookingId/cancel`, WORKER-only):
 * - Only `CONFIRMED` bookings can cancel → 200 `{ bookingId, status: 'CANCELLED' }`
 *   (slot is freed server-side; FILLED shifts reopen)
 * - 404 `BOOKING_NOT_FOUND`, 403 `FORBIDDEN` (not owner),
 *   409 `BOOKING_NOT_CANCELLABLE`
 * No client-side status flip: the list updates only after the server confirms.
 */
export interface CancelBookingResult {
  bookingId: string;
  status: string;
}

const CANCEL_ERROR_COPY: Record<string, string> = {
  BOOKING_NOT_FOUND: 'This booking could not be found. Refresh My Shifts to sync.',
  FORBIDDEN: 'You can only cancel your own bookings.',
  BOOKING_NOT_CANCELLABLE: 'Only confirmed upcoming shifts can be cancelled now.',
};

export function describeCancelError(err: unknown): string {
  if (err instanceof ApiClientError && err.code && CANCEL_ERROR_COPY[err.code]) {
    return CANCEL_ERROR_COPY[err.code]!;
  }
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Failed to cancel this shift. Please try again.';
}

export async function cancelBooking(
  http: HttpClient,
  bookingId: string,
): Promise<CancelBookingResult> {
  const connectivity = await getConnectivityState();
  if (connectivity.kind === 'offline') {
    throw new Error(OFFLINE_MUTATION_MESSAGE);
  }
  const token = await getAccessToken();
  if (token) http.setToken(token);

  try {
    return await http.request<CancelBookingResult>(`/api/v1/bookings/${bookingId}/cancel`, {
      method: 'POST',
    });
  } catch (err) {
    if (err instanceof ApiClientError && err.status === 401) {
      const refreshed = await refreshSession();
      if (!refreshed) throw err;
      http.setToken(refreshed.accessToken);
      return http.request<CancelBookingResult>(`/api/v1/bookings/${bookingId}/cancel`, {
        method: 'POST',
      });
    }
    throw err;
  }
}
