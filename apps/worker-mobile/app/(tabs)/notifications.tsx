import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import { clearSessionTokens, getAccessToken, refreshSession } from '../../src/lib/auth';
import { notifySessionInvalidated } from '../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

/**
 * Notifications (CP-79).
 *
 * Backend reality (verified): `NotificationService` stores per-user
 * notifications in Redis (`notifications:user:<id>`, max 50, channels
 * PUSH/WHATSAPP/SOCKET) but NO HTTP route exposes them yet — there is no
 * `GET /api/v1/notifications`, no mark-read route, and no device-token
 * registration route. This screen therefore attempts the future read and:
 * - 200 → renders server rows only (title/body/channel/read/createdAt)
 * - 404 → honest "notifications aren't available yet" state (no fake inbox)
 * - other errors → Retry (401 → one refresh-retry → sign-in)
 *
 * Push permission: `expo-notifications` is requested only when the user taps
 * Enable Push Alerts (explain copy on the button card; onboarding already
 * explained it in CP-53). No Expo push token is requested, stored, or sent —
 * there is nowhere verified to send it, and permission alone registers
 * nothing. Listener/deep-link handling ships with the backend route (pushes
 * can't arrive until then); the handler below only prevents default foreground
 * banners, it fabricates no notifications.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

interface WorkerNotification {
  id: string;
  channel?: string | null;
  title: string;
  body: string;
  read?: boolean | null;
  createdAt?: string | null;
}

type NotifState =
  | { kind: 'loading' }
  | { kind: 'ready'; items: WorkerNotification[] }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string };

type PushPermissionState = 'unknown' | 'checking' | 'granted' | 'denied' | 'error';

function formatNotifTime(iso: string | null | undefined): string {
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

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<NotifState>({ kind: 'loading' });
  const [pushState, setPushState] = useState<PushPermissionState>('unknown');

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

  const loadNotifications = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const res = await withAuthRetry(() =>
        http.request<{ notifications: WorkerNotification[] }>('/api/v1/notifications'),
      );
      setState({ kind: 'ready', items: res.notifications ?? [] });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      if (err instanceof ApiClientError && err.status === 404) {
        setState({ kind: 'unavailable' });
        return;
      }
      setState({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Failed to load notifications',
      });
    }
  }, [handleSessionExpired, withAuthRetry]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const current = await Notifications.getPermissionsAsync();
        if (!active) return;
        setPushState(
          current.status === 'granted'
            ? 'granted'
            : current.status === 'denied'
              ? 'denied'
              : 'unknown',
        );
      } catch {
        if (active) setPushState('error');
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleEnablePushAlerts() {
    if (pushState === 'checking' || pushState === 'granted') return;
    setPushState('checking');
    try {
      const result = await Notifications.requestPermissionsAsync();
      setPushState(
        result.status === 'granted' ? 'granted' : result.status === 'denied' ? 'denied' : 'unknown',
      );
    } catch {
      setPushState('error');
    }
  }

  const refreshing = state.kind === 'loading';

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView
        contentContainerStyle={mobileStyles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadNotifications()}
            colors={[ROZORA_COLORS.primary]}
            tintColor={ROZORA_COLORS.primary}
          />
        }
      >
        <Text style={MOBILE_TYPOGRAPHY.title}>Notifications</Text>
        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Booking confirmations, shift reminders, and payout updates. Pull down to refresh.
        </Text>

        <View style={[mobileStyles.card, { gap: 10 }]}>
          <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Push alerts</Text>
          <Text style={MOBILE_TYPOGRAPHY.muted}>
            Get booking and payout alerts on this device. Rozora asks only when you tap below —
            nothing is registered until the server push endpoint is live.
          </Text>
          {pushState === 'granted' ? (
            <Text style={mobileStyles.successText}>Push alerts allowed on this device.</Text>
          ) : pushState === 'denied' ? (
            <Text style={mobileStyles.errorText}>
              Push permission is off. Enable Notifications for Rozora Worker in Settings to receive
              alerts.
            </Text>
          ) : pushState === 'error' ? (
            <Text style={mobileStyles.errorText}>
              Could not check notification permission. Please try again.
            </Text>
          ) : (
            <Pressable
              onPress={() => void handleEnablePushAlerts()}
              disabled={pushState === 'checking'}
              accessibilityRole="button"
              accessibilityLabel="Enable push alerts on this device"
              accessibilityState={{ disabled: pushState === 'checking' }}
              style={[
                mobileStyles.buttonBase,
                mobileStyles.primaryButton,
                pushState === 'checking' && { opacity: 0.55 },
              ]}
            >
              <Text style={mobileStyles.buttonTextLight}>
                {pushState === 'checking' ? 'Checking...' : 'Enable Push Alerts'}
              </Text>
            </Pressable>
          )}
        </View>

        {refreshing && state.kind === 'loading' && (
          <ActivityIndicator
            color={ROZORA_COLORS.primary}
            accessibilityLabel="Loading notifications"
          />
        )}

        {state.kind === 'error' && (
          <View style={{ gap: 8 }}>
            <Text
              style={mobileStyles.errorText}
              accessibilityLabel={`Error: ${state.message}`}
              accessibilityLiveRegion="polite"
            >
              {state.message}
            </Text>
            <Pressable
              onPress={() => void loadNotifications()}
              accessibilityRole="button"
              accessibilityLabel="Retry loading notifications"
              style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
            >
              <Text style={mobileStyles.buttonTextLight}>Retry</Text>
            </Pressable>
          </View>
        )}

        {state.kind === 'unavailable' && (
          <View style={[mobileStyles.card, { gap: 8 }]}>
            <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Notifications aren&apos;t available yet</Text>
            <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
              Rozora&apos;s notification inbox isn&apos;t live in the app yet. Booking and payout
              updates will appear here once the server endpoint launches — nothing is being hidden
              from you.
            </Text>
          </View>
        )}

        {state.kind === 'ready' && state.items.length === 0 && (
          <Text style={mobileStyles.successText}>
            No notifications yet. Booking confirmations and payout updates will appear here.
          </Text>
        )}

        {state.kind === 'ready' &&
          state.items.map((item) => (
            <View key={item.id} style={[mobileStyles.card, { gap: 6 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: item.read ? ROZORA_COLORS.success : ROZORA_COLORS.primary,
                  }}
                />
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{item.title}</Text>
              </View>
              <Text style={MOBILE_TYPOGRAPHY.body}>{item.body}</Text>
              <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                {formatNotifTime(item.createdAt)}
                {item.channel ? ` • ${item.channel}` : ''}
                {typeof item.read === 'boolean' ? (item.read ? ' • Read' : ' • Unread') : ''}
              </Text>
            </View>
          ))}

        <Text style={MOBILE_TYPOGRAPHY.muted}>
          In-app list only today. Tapping a notification to open its shift or payout arrives with
          the server endpoint.
        </Text>
      </ScrollView>
    </View>
  );
}
