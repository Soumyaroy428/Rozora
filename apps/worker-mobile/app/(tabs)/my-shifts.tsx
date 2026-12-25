import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import { EmptyStateCard, SkeletonList } from '../../src/components/skeleton-card';
import { clearSessionTokens, getAccessToken, refreshSession } from '../../src/lib/auth';
import { cancelBooking, describeCancelError } from '../../src/lib/cancelBooking';
import { openDirections } from '../../src/lib/navigation';
import { notifySessionInvalidated } from '../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

import { API_BASE } from '../../src/lib/env';
const http = new HttpClient(API_BASE);

/**
 * My Shifts (CP-68).
 *
 * Backend contract (`GET /api/v1/bookings`, WORKER-only): returns
 * `{ bookings: ShiftBooking[] }` ordered newest-first, each with its shift
 * (title, start/end, total wage) and store (name, hubSlug). Statuses are the
 * Prisma `BookingStatus` enum exactly: CONFIRMED, STANDBY, CHECKED_IN,
 * COMPLETED, NO_SHOW, CANCELLED, DISPUTED — no statuses are invented here.
 * Filter chips are derived from statuses actually present in the response.
 * Cancellation (CP-69): CONFIRMED bookings show Cancel → inline confirm →
 * `POST /api/v1/bookings/:id/cancel`; the list updates only on server success.
 */
type BookingStatus =
  'CONFIRMED' | 'STANDBY' | 'CHECKED_IN' | 'COMPLETED' | 'NO_SHOW' | 'CANCELLED' | 'DISPUTED';

interface WorkerBooking {
  id: string;
  status: BookingStatus;
  shiftId: string;
  createdAt: string;
  shift: {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    totalWagePaise: number;
    store: { id: string; name: string; hubSlug: string };
  } | null;
}

const STATUS_LABEL: Record<BookingStatus, string> = {
  CONFIRMED: 'Confirmed',
  STANDBY: 'Standby',
  CHECKED_IN: 'Checked in',
  COMPLETED: 'Completed',
  NO_SHOW: 'No-show',
  CANCELLED: 'Cancelled',
  DISPUTED: 'Disputed',
};

const STATUS_ORDER: BookingStatus[] = [
  'CONFIRMED',
  'STANDBY',
  'CHECKED_IN',
  'COMPLETED',
  'DISPUTED',
  'NO_SHOW',
  'CANCELLED',
];

function statusColor(status: BookingStatus): string {
  switch (status) {
    case 'COMPLETED':
      return ROZORA_COLORS.success;
    case 'CHECKED_IN':
      return ROZORA_COLORS.primary;
    case 'CONFIRMED':
      return ROZORA_COLORS.primaryDark;
    case 'STANDBY':
    case 'DISPUTED':
      return ROZORA_COLORS.warning;
    case 'NO_SHOW':
    case 'CANCELLED':
      return ROZORA_COLORS.danger;
    default:
      return ROZORA_COLORS.textMuted;
  }
}

function formatPaise(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

function formatShiftTime(iso: string): string {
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

export default function MyShiftsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [bookings, setBookings] = useState<WorkerBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<BookingStatus | 'ALL'>('ALL');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelErrorById, setCancelErrorById] = useState<Record<string, string>>({});
  const [cancelledBanner, setCancelledBanner] = useState<string | null>(null);

  const handleSessionExpired = useCallback(async () => {
    await clearSessionTokens();
    notifySessionInvalidated();
    router.replace('/sign-in');
  }, [router]);

  const loadBookings = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const token = await getAccessToken();
      if (token) http.setToken(token);
      try {
        const res = await http.request<{ bookings: WorkerBooking[] }>('/api/v1/bookings');
        setBookings(res.bookings);
      } catch (err) {
        if (err instanceof ApiClientError && err.status === 401) {
          const refreshed = await refreshSession();
          if (!refreshed) throw err;
          http.setToken(refreshed.accessToken);
          const res = await http.request<{ bookings: WorkerBooking[] }>('/api/v1/bookings');
          setBookings(res.bookings);
        } else {
          throw err;
        }
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load your shifts');
    } finally {
      setLoading(false);
    }
  }, [handleSessionExpired]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  async function handleCancel(bookingId: string) {
    if (cancellingId) return;
    setCancellingId(bookingId);
    setCancelErrorById((prev) => ({ ...prev, [bookingId]: '' }));
    setCancelledBanner(null);
    try {
      const result = await cancelBooking(http, bookingId);
      setBookings((prev) =>
        prev.map((booking) =>
          booking.id === bookingId
            ? { ...booking, status: result.status as BookingStatus }
            : booking,
        ),
      );
      setConfirmingId(null);
      setCancelledBanner('Shift cancelled. The slot has been released.');
      await loadBookings();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setCancelErrorById((prev) => ({ ...prev, [bookingId]: describeCancelError(err) }));
      await loadBookings();
    } finally {
      setCancellingId(null);
    }
  }

  const presentStatuses = useMemo(() => {
    const present = new Set(bookings.map((booking) => booking.status));
    return STATUS_ORDER.filter((status) => present.has(status));
  }, [bookings]);

  const visibleBookings =
    filter === 'ALL' ? bookings : bookings.filter((booking) => booking.status === filter);

  const hasActiveFilter = filter !== 'ALL';

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView
        contentContainerStyle={mobileStyles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => void loadBookings()}
            colors={[ROZORA_COLORS.primary]}
            tintColor={ROZORA_COLORS.primary}
          />
        }
      >
        <Text style={MOBILE_TYPOGRAPHY.title}>My Shifts</Text>
        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Your claimed shifts, newest first. Pull down to refresh.
        </Text>

        {loading && bookings.length === 0 && <SkeletonList count={3} label="Loading your shifts" />}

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
              onPress={() => void loadBookings()}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Retry loading my shifts"
              accessibilityState={{ disabled: loading }}
              style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
            >
              <Text style={mobileStyles.buttonTextLight}>Retry</Text>
            </Pressable>
          </View>
        )}

        {!loading && !error && bookings.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Pressable
              onPress={() => setFilter('ALL')}
              accessibilityRole="button"
              accessibilityLabel="Show all my shifts"
              accessibilityState={{ selected: filter === 'ALL' }}
              style={[
                mobileStyles.buttonBase,
                filter === 'ALL' ? mobileStyles.primaryButton : mobileStyles.secondaryButton,
              ]}
            >
              <Text
                style={
                  filter === 'ALL' ? mobileStyles.buttonTextLight : mobileStyles.buttonTextDark
                }
              >
                All ({bookings.length})
              </Text>
            </Pressable>
            {presentStatuses.map((status) => {
              const selected = filter === status;
              return (
                <Pressable
                  key={status}
                  onPress={() => setFilter(status)}
                  accessibilityRole="button"
                  accessibilityLabel={`Show ${STATUS_LABEL[status]} shifts`}
                  accessibilityState={{ selected }}
                  style={[
                    mobileStyles.buttonBase,
                    selected ? mobileStyles.primaryButton : mobileStyles.secondaryButton,
                  ]}
                >
                  <Text
                    style={selected ? mobileStyles.buttonTextLight : mobileStyles.buttonTextDark}
                  >
                    {STATUS_LABEL[status]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        {cancelledBanner && (
          <Text
            style={mobileStyles.successText}
            accessibilityLabel={cancelledBanner}
            accessibilityLiveRegion="polite"
          >
            {cancelledBanner}
          </Text>
        )}

        {!loading && !error && bookings.length === 0 && (
          <EmptyStateCard
            title="No shifts claimed yet"
            body="Browse available employer shifts to claim your first shift."
            actionLabel="Browse Shifts"
            onAction={() => router.push('/(tabs)')}
          />
        )}

        {!loading && !error && bookings.length > 0 && visibleBookings.length === 0 && (
          <EmptyStateCard
            title={`No ${filter !== 'ALL' ? STATUS_LABEL[filter].toLowerCase() : ''} shifts`}
            body={
              hasActiveFilter
                ? 'Switch back to All to view all of your claimed shifts.'
                : 'Your shifts will appear here.'
            }
            actionLabel={hasActiveFilter ? 'Show All' : undefined}
            onAction={hasActiveFilter ? () => setFilter('ALL') : undefined}
          />
        )}

        {visibleBookings.map((booking) => (
          <View key={booking.id} style={[mobileStyles.card, { gap: 6 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: statusColor(booking.status),
                }}
              />
              <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{booking.shift?.title ?? 'Shift'}</Text>
            </View>
            <Text
              style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}
              accessibilityLabel={`Status ${STATUS_LABEL[booking.status]}`}
            >
              {STATUS_LABEL[booking.status]}
            </Text>
            {booking.shift ? (
              <>
                <Text style={MOBILE_TYPOGRAPHY.muted}>
                  {booking.shift.store.name} • Zone {booking.shift.store.hubSlug}
                </Text>
                <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
                  {formatShiftTime(booking.shift.startTime)} –{' '}
                  {formatShiftTime(booking.shift.endTime)}
                </Text>
                <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                  {formatPaise(booking.shift.totalWagePaise)} total
                </Text>
                <Pressable
                  onPress={() =>
                    void openDirections({
                      storeName: booking.shift!.store.name,
                      hubSlug: booking.shift!.store.hubSlug,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Navigate to ${booking.shift.store.name}`}
                  style={[mobileStyles.buttonBase, mobileStyles.secondaryButton, { marginTop: 4 }]}
                >
                  <Text style={mobileStyles.buttonTextDark}>Navigate to Store</Text>
                </Pressable>
              </>
            ) : (
              <Text style={MOBILE_TYPOGRAPHY.muted}>Shift details unavailable</Text>
            )}

            {cancelErrorById[booking.id] ? (
              <Text
                style={mobileStyles.errorText}
                accessibilityLabel={`Cancel error: ${cancelErrorById[booking.id]}`}
                accessibilityLiveRegion="polite"
              >
                {cancelErrorById[booking.id]}
              </Text>
            ) : null}

            {booking.status === 'CONFIRMED' &&
              (confirmingId === booking.id ? (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <Text style={MOBILE_TYPOGRAPHY.body}>
                    Cancel this shift? Your slot will be released for other workers and this booking
                    will show as Cancelled.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <Pressable
                      onPress={() => void handleCancel(booking.id)}
                      disabled={cancellingId === booking.id}
                      accessibilityRole="button"
                      accessibilityLabel="Confirm cancel this shift"
                      accessibilityState={{ disabled: cancellingId === booking.id }}
                      style={[
                        mobileStyles.buttonBase,
                        mobileStyles.primaryDarkButton,
                        { flex: 1 },
                        cancellingId === booking.id && { opacity: 0.55 },
                      ]}
                    >
                      <Text style={mobileStyles.buttonTextLight}>
                        {cancellingId === booking.id ? 'Cancelling...' : 'Yes, Cancel Shift'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setConfirmingId(null)}
                      disabled={cancellingId === booking.id}
                      accessibilityRole="button"
                      accessibilityLabel="Keep this shift"
                      accessibilityState={{ disabled: cancellingId === booking.id }}
                      style={[
                        mobileStyles.buttonBase,
                        mobileStyles.secondaryButton,
                        { flex: 1 },
                        cancellingId === booking.id && { opacity: 0.55 },
                      ]}
                    >
                      <Text style={mobileStyles.buttonTextDark}>Keep Shift</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  onPress={() => {
                    setConfirmingId(booking.id);
                    setCancelledBanner(null);
                    setCancelErrorById((prev) => ({ ...prev, [booking.id]: '' }));
                  }}
                  disabled={cancellingId !== null}
                  accessibilityRole="button"
                  accessibilityLabel={`Cancel ${booking.shift?.title ?? 'this shift'}`}
                  accessibilityState={{ disabled: cancellingId !== null }}
                  style={[
                    mobileStyles.buttonBase,
                    mobileStyles.secondaryButton,
                    { marginTop: 4 },
                    cancellingId !== null && { opacity: 0.55 },
                  ]}
                >
                  <Text style={mobileStyles.buttonTextDark}>Cancel Shift</Text>
                </Pressable>
              ))}
          </View>
        ))}

        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Only confirmed upcoming shifts can be cancelled. Check-in and payouts live in their tabs.
        </Text>
      </ScrollView>
    </View>
  );
}
