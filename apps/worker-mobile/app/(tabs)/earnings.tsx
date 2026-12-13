import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import { clearSessionTokens, getAccessToken, refreshSession } from '../../src/lib/auth';
import { notifySessionInvalidated } from '../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

/**
 * Earnings overview (CP-77).
 *
 * Backend reality (verified): there is NO worker earnings/payouts read
 * endpoint — `GET /api/v1/worker/payouts`, withdraw, and balance routes do
 * not exist (the previous screen posted to invented
 * `/api/v1/worker/payouts/withdraw` and showed fake queued success — removed).
 * `Payout` rows exist server-side (PENDING→SUCCESS/FAILED via Cashfree
 * webhooks) but are not exposed to workers yet.
 *
 * What this screen CAN show honestly from `GET /api/v1/bookings`: completed
 * shifts with their server `totalWagePaise`. Totals below are labelled
 * exactly that — completed-shift wages — never "paid out" states.
 *
 * Payout history (CP-78): attempts the future `GET /api/v1/worker/payouts`
 * read; 404 today (no route registered) renders the honest unavailable
 * state above, and real PENDING/PROCESSING/SUCCESS/FAILED/REVERSED rows
 * (amount, UPI VPA, UTR, failure reason) render defensively once it ships.
 */
type PayoutStatus = 'PENDING' | 'PROCESSING' | 'SUCCESS' | 'FAILED' | 'REVERSED';

interface WorkerPayout {
  id: string;
  bookingId?: string;
  amountPaise: number | string;
  upiVpa?: string | null;
  status: PayoutStatus | string;
  utrNumber?: string | null;
  failureReason?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  booking?: { shift?: { title?: string | null } | null } | null;
}

const PAYOUT_LABEL: Record<string, string> = {
  PENDING: 'Pending',
  PROCESSING: 'Processing',
  SUCCESS: 'Paid',
  FAILED: 'Failed',
  REVERSED: 'Reversed',
};

function payoutColor(status: string): string {
  switch (status) {
    case 'SUCCESS':
      return ROZORA_COLORS.success;
    case 'FAILED':
    case 'REVERSED':
      return ROZORA_COLORS.danger;
    case 'PROCESSING':
      return ROZORA_COLORS.primary;
    default:
      return ROZORA_COLORS.warning;
  }
}

interface EarningBooking {
  id: string;
  status: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  shift: {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    totalWagePaise: number | string;
    store: { id: string; name: string; hubSlug: string };
  } | null;
}

function toPaiseNumber(value: number | string | null | undefined): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function formatPaise(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

function formatShiftTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export default function WorkerEarningsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [bookings, setBookings] = useState<EarningBooking[]>([]);
  const [payouts, setPayouts] = useState<WorkerPayout[] | null>(null);
  const [payoutsUnavailable, setPayoutsUnavailable] = useState(false);
  const [payoutsError, setPayoutsError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleSessionExpired = useCallback(async () => {
    await clearSessionTokens();
    notifySessionInvalidated();
    router.replace('/sign-in');
  }, [router]);

  const loadPayouts = useCallback(async () => {
    setPayoutsError(null);
    try {
      const token = await getAccessToken();
      if (token) http.setToken(token);
      const requestPayouts = () =>
        http.request<{ payouts: WorkerPayout[] }>('/api/v1/worker/payouts');
      try {
        const res = await requestPayouts();
        setPayouts(res.payouts ?? []);
        setPayoutsUnavailable(false);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          const refreshed = await refreshSession();
          if (!refreshed) throw err;
          http.setToken(refreshed.accessToken);
          const res = await requestPayouts();
          setPayouts(res.payouts ?? []);
          setPayoutsUnavailable(false);
        } else if (err instanceof ApiClientError && err.status === 404) {
          // Expected today: no worker payouts read route is registered yet.
          setPayoutsUnavailable(true);
        } else {
          throw err;
        }
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        throw err;
      }
      setPayoutsError(err instanceof Error ? err.message : 'Failed to load payout history');
    }
  }, []);

  const loadEarnings = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const token = await getAccessToken();
      if (token) http.setToken(token);
      try {
        const res = await http.request<{ bookings: EarningBooking[] }>('/api/v1/bookings');
        setBookings(res.bookings);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          const refreshed = await refreshSession();
          if (!refreshed) throw err;
          http.setToken(refreshed.accessToken);
          const res = await http.request<{ bookings: EarningBooking[] }>('/api/v1/bookings');
          setBookings(res.bookings);
        } else {
          throw err;
        }
      }
      await loadPayouts().catch((err: unknown) => {
        if (err instanceof ApiClientError && err.status === 401) {
          throw err;
        }
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load your earnings');
    } finally {
      setLoading(false);
    }
  }, [handleSessionExpired, loadPayouts]);

  useEffect(() => {
    void loadEarnings();
  }, [loadEarnings]);

  const completed = useMemo(
    () => bookings.filter((booking) => booking.status === 'COMPLETED'),
    [bookings],
  );
  const inProgress = useMemo(
    () =>
      bookings.filter(
        (booking) => booking.status === 'CHECKED_IN' || booking.status === 'CONFIRMED',
      ),
    [bookings],
  );
  const completedTotalPaise = useMemo(
    () => completed.reduce((sum, booking) => sum + toPaiseNumber(booking.shift?.totalWagePaise), 0),
    [completed],
  );
  const upcomingTotalPaise = useMemo(
    () =>
      inProgress.reduce((sum, booking) => sum + toPaiseNumber(booking.shift?.totalWagePaise), 0),
    [inProgress],
  );

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView
        contentContainerStyle={mobileStyles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => void loadEarnings()}
            colors={[ROZORA_COLORS.primary]}
            tintColor={ROZORA_COLORS.primary}
          />
        }
      >
        <Text style={MOBILE_TYPOGRAPHY.title}>Earnings</Text>
        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Wages from your completed shifts, straight from Rozora&apos;s records. Pull down to
          refresh.
        </Text>

        {loading && bookings.length === 0 && (
          <ActivityIndicator color={ROZORA_COLORS.primary} accessibilityLabel="Loading earnings" />
        )}

        {error && (
          <View style={{ gap: 8 }}>
            <Text
              style={mobileStyles.errorText}
              accessibilityLabel={`Error: ${error}`}
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
            <Pressable
              onPress={() => void loadEarnings()}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Retry loading earnings"
              accessibilityState={{ disabled: loading }}
              style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
            >
              <Text style={mobileStyles.buttonTextLight}>Retry</Text>
            </Pressable>
          </View>
        )}

        {!loading && !error && (
          <>
            <View style={[mobileStyles.card, { gap: 10 }]}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={MOBILE_TYPOGRAPHY.muted}>Completed-shift wages</Text>
                <Text
                  style={[
                    MOBILE_TYPOGRAPHY.body,
                    MOBILE_TYPOGRAPHY.tabular,
                    { fontWeight: '800', fontSize: 20, color: ROZORA_COLORS.primaryDark },
                  ]}
                  accessibilityLabel={`Completed shift wages ${formatPaise(completedTotalPaise)} across ${completed.length} shifts`}
                >
                  {formatPaise(completedTotalPaise)}
                </Text>
              </View>
              <Text style={MOBILE_TYPOGRAPHY.muted}>
                {completed.length} completed shift{completed.length === 1 ? '' : 's'} • Shift totals
                before payout processing
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={MOBILE_TYPOGRAPHY.muted}>Upcoming / in-progress shift totals</Text>
                <Text
                  style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular, { fontWeight: '700' }]}
                  accessibilityLabel={`Upcoming shift totals ${formatPaise(upcomingTotalPaise)}`}
                >
                  {formatPaise(upcomingTotalPaise)}
                </Text>
              </View>
            </View>

            <View style={[mobileStyles.card, { gap: 10 }]}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Payout history</Text>
                <Pressable
                  onPress={() => void loadPayouts()}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh payout history"
                  style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
                >
                  <Text style={mobileStyles.buttonTextDark}>Refresh</Text>
                </Pressable>
              </View>

              {payoutsError ? (
                <View style={{ gap: 8 }}>
                  <Text
                    style={mobileStyles.errorText}
                    accessibilityLabel={`Payout history error: ${payoutsError}`}
                    accessibilityLiveRegion="polite"
                  >
                    {payoutsError}
                  </Text>
                  <Pressable
                    onPress={() => void loadPayouts()}
                    accessibilityRole="button"
                    accessibilityLabel="Retry loading payout history"
                    style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
                  >
                    <Text style={mobileStyles.buttonTextLight}>Retry</Text>
                  </Pressable>
                </View>
              ) : payoutsUnavailable || payouts === null ? (
                <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
                  Payout tracking isn&apos;t available in the app yet. Rozora pays completed shifts
                  to your verified UPI account server-side — per-payout status will appear here once
                  the payouts API is live. Nothing on this screen is a payment promise or a
                  withdrawal.
                </Text>
              ) : payouts.length === 0 ? (
                <Text style={mobileStyles.successText}>
                  No payouts yet. Payouts appear here after a completed shift is processed.
                </Text>
              ) : (
                payouts.map((payout) => (
                  <View key={payout.id} style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View
                        style={{
                          width: 12,
                          height: 12,
                          borderRadius: 6,
                          backgroundColor: payoutColor(payout.status),
                        }}
                      />
                      <Text style={MOBILE_TYPOGRAPHY.cardTitle}>
                        {payout.booking?.shift?.title ?? 'Shift payout'}
                      </Text>
                    </View>
                    <Text
                      style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}
                      accessibilityLabel={`Payout status ${PAYOUT_LABEL[payout.status] ?? payout.status}`}
                    >
                      {PAYOUT_LABEL[payout.status] ?? payout.status}
                    </Text>
                    <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
                      {formatPaise(toPaiseNumber(payout.amountPaise))}
                    </Text>
                    {payout.upiVpa ? (
                      <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                        To: {payout.upiVpa}
                      </Text>
                    ) : null}
                    {payout.utrNumber ? (
                      <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                        UTR: {payout.utrNumber}
                      </Text>
                    ) : null}
                    {payout.failureReason ? (
                      <Text style={mobileStyles.errorText}>{payout.failureReason}</Text>
                    ) : null}
                    <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                      {formatShiftTime(payout.updatedAt ?? payout.createdAt ?? null)}
                    </Text>
                  </View>
                ))
              )}

              <Text style={MOBILE_TYPOGRAPHY.muted}>
                Payout timing depends on employer funding and bank processing — no delivery date is
                promised here.
              </Text>
            </View>

            {completed.length === 0 ? (
              <Text style={mobileStyles.successText}>
                No completed shifts yet. Claim a shift from Nearby shifts — its wage will appear
                here once you check out.
              </Text>
            ) : (
              completed.map((booking) => (
                <View key={booking.id} style={[mobileStyles.card, { gap: 6 }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        backgroundColor: ROZORA_COLORS.success,
                      }}
                    />
                    <Text style={MOBILE_TYPOGRAPHY.cardTitle}>
                      {booking.shift?.title ?? 'Shift'}
                    </Text>
                  </View>
                  <Text style={MOBILE_TYPOGRAPHY.muted}>
                    {booking.shift?.store.name ?? 'Store'} • Zone{' '}
                    {booking.shift?.store.hubSlug ?? '—'}
                  </Text>
                  <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
                    {formatPaise(toPaiseNumber(booking.shift?.totalWagePaise))} shift total
                  </Text>
                  <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                    Checked in: {formatShiftTime(booking.checkInAt)}
                  </Text>
                  <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                    Checked out: {formatShiftTime(booking.checkOutAt)}
                  </Text>
                </View>
              ))
            )}

            <Text style={MOBILE_TYPOGRAPHY.muted}>
              Amounts are server shift totals in rupees. Payout timing depends on employer funding
              and bank processing.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}
