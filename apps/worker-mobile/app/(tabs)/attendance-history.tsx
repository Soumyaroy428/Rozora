import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import { EmptyStateCard, SkeletonList } from '../../src/components/skeleton-card';
import { clearSessionTokens, getAccessToken, refreshSession } from '../../src/lib/auth';
import { notifySessionInvalidated } from '../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

import { API_BASE } from '../../src/lib/env';
const http = new HttpClient(API_BASE);

/**
 * Attendance history (CP-76).
 *
 * Backend reality (verified): there is NO dedicated attendance-history
 * endpoint. `GET /api/v1/bookings` returns the full Prisma `ShiftBooking`
 * rows (including `checkInAt`, `checkInDistanceM`, `checkInSelfieKey`,
 * `checkOutAt` once the CP-71/75 routes exist), ordered newest-first. This
 * screen filters to attendance-bearing statuses (CHECKED_IN / COMPLETED /
 * DISPUTED) and renders only server-returned evidence fields — times,
 * distance, and selfie-key presence. The selfie image itself is never shown:
 * `GET /attendance/selfie-read-url` is employer/admin-only by design.
 */
type HistoryStatus = 'CHECKED_IN' | 'COMPLETED' | 'DISPUTED';

interface HistoryBooking {
  id: string;
  status: string;
  checkInAt: string | null;
  checkInDistanceM: number | string | null;
  checkInSelfieKey: string | null;
  checkOutAt: string | null;
  shift: {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    store: { id: string; name: string; hubSlug: string };
  } | null;
}

const HISTORY_STATUSES: HistoryStatus[] = ['CHECKED_IN', 'COMPLETED', 'DISPUTED'];

const STATUS_LABEL: Record<HistoryStatus, string> = {
  CHECKED_IN: 'Checked in',
  COMPLETED: 'Completed',
  DISPUTED: 'Disputed',
};

function statusColor(status: string): string {
  switch (status) {
    case 'COMPLETED':
      return ROZORA_COLORS.success;
    case 'CHECKED_IN':
      return ROZORA_COLORS.primary;
    case 'DISPUTED':
      return ROZORA_COLORS.warning;
    default:
      return ROZORA_COLORS.textMuted;
  }
}

function formatTime(iso: string | null): string {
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

function formatDistance(value: number | string | null): string {
  const meters = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export default function AttendanceHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState<HistoryBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<HistoryStatus | 'ALL'>('ALL');

  const handleSessionExpired = useCallback(async () => {
    await clearSessionTokens();
    notifySessionInvalidated();
    router.replace('/sign-in');
  }, [router]);

  /** Runs `fn` with the stored access token; on 401 refreshes once and retries. */
  const withAuthRetry = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    const token = await getAccessToken();
    if (token) http.setToken(token);
    try {
      return await fn();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        const refreshed = await refreshSession();
        if (!refreshed) throw err;
        http.setToken(refreshed.accessToken);
        return fn();
      }
      throw err;
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await withAuthRetry(() =>
        http.request<{ bookings: HistoryBooking[] }>('/api/v1/bookings'),
      );
      setHistory(
        res.bookings.filter((booking) =>
          HISTORY_STATUSES.includes(booking.status as HistoryStatus),
        ),
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load attendance history');
    } finally {
      setLoading(false);
    }
  }, [handleSessionExpired, withAuthRetry]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const presentStatuses = useMemo(() => {
    const present = new Set(history.map((booking) => booking.status));
    return HISTORY_STATUSES.filter((status) => present.has(status));
  }, [history]);

  const visibleHistory =
    filter === 'ALL' ? history : history.filter((booking) => booking.status === filter);

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView
        contentContainerStyle={mobileStyles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() => void loadHistory()}
            colors={[ROZORA_COLORS.primary]}
            tintColor={ROZORA_COLORS.primary}
          />
        }
      >
        <Text style={MOBILE_TYPOGRAPHY.title}>Attendance History</Text>
        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Server-confirmed check-ins and check-outs, newest first. Pull down to refresh.
        </Text>

        {loading && history.length === 0 && (
          <SkeletonList count={3} label="Loading attendance history" />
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
              onPress={() => void loadHistory()}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Retry loading attendance history"
              accessibilityState={{ disabled: loading }}
              style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
            >
              <Text style={mobileStyles.buttonTextLight}>Retry</Text>
            </Pressable>
          </View>
        )}

        {!loading && !error && history.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Pressable
              onPress={() => setFilter('ALL')}
              accessibilityRole="button"
              accessibilityLabel="Show all attendance history"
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
                All ({history.length})
              </Text>
            </Pressable>
            {presentStatuses.map((status) => {
              const selected = filter === status;
              return (
                <Pressable
                  key={status}
                  onPress={() => setFilter(status)}
                  accessibilityRole="button"
                  accessibilityLabel={`Show ${STATUS_LABEL[status]} history`}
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

        {!loading && !error && history.length === 0 && (
          <EmptyStateCard
            title="No attendance history yet"
            body="Once you check in to a shift, your server-confirmed times will appear here."
          />
        )}

        {!loading && !error && history.length > 0 && visibleHistory.length === 0 && (
          <EmptyStateCard
            title={`No ${filter !== 'ALL' ? STATUS_LABEL[filter].toLowerCase() : ''} attendance`}
            body="Switch back to All to see your full attendance record."
            actionLabel="Show All"
            onAction={() => setFilter('ALL')}
          />
        )}

        {visibleHistory.map((booking) => (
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
              accessibilityLabel={`Status ${booking.status}`}
            >
              {STATUS_LABEL[booking.status as HistoryStatus] ?? booking.status}
            </Text>
            {booking.shift ? (
              <Text style={MOBILE_TYPOGRAPHY.muted}>
                {booking.shift.store.name} • Zone {booking.shift.store.hubSlug}
              </Text>
            ) : (
              <Text style={MOBILE_TYPOGRAPHY.muted}>Shift details unavailable</Text>
            )}
            <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
              Checked in: {formatTime(booking.checkInAt)}
            </Text>
            <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
              Checked out: {formatTime(booking.checkOutAt)}
            </Text>
            <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
              Distance from store at check-in: {formatDistance(booking.checkInDistanceM)}
            </Text>
            <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
              Selfie evidence: {booking.checkInSelfieKey ? 'Captured' : 'Not captured'}
            </Text>
          </View>
        ))}

        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Times and distances come from Rozora&apos;s server records. Selfie photos are kept private
          and reviewed by operations.
        </Text>
      </ScrollView>
    </View>
  );
}
