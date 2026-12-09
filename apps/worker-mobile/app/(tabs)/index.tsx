import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import {
  clearSessionTokens,
  logoutSession,
  refreshSession,
  restoreSession,
} from '../../src/lib/auth';
import { getOnboardingCompleted } from '../../src/lib/onboarding';
import { subscribeToSessionInvalidation } from '../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

interface NearbyShift {
  id: string;
  title: string;
  hourlyWagePaise: number;
  slotsTotal: number;
  slotsFilled: number;
}

/**
 * Worker home tab.
 *
 * Session bootstrap (CP-55): onboarding gate, then `restoreSession()` validates
 * the stored access token via `GET /api/v1/me` and transparently refreshes an
 * expired (15m) access token. Dead refresh tokens clear storage and route to
 * sign-in; transient network failures keep tokens and show a retry state.
 * Any later 401 (e.g. claim after expiry) triggers one refresh-and-retry,
 * then session invalidation if still unauthorized.
 */
export default function WorkerHomeScreen() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [shifts, setShifts] = useState<NearbyShift[]>([]);
  const [loading, setLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const retryAttemptedRef = useRef(false);
  const insets = useSafeAreaInsets();

  const goToSignIn = useCallback(async () => {
    await clearSessionTokens();
    setReady(false);
    router.replace('/sign-in');
  }, [router]);

  useEffect(() => {
    const unsubscribe = subscribeToSessionInvalidation(() => {
      void goToSignIn();
    });
    return unsubscribe;
  }, [goToSignIn]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const done = await getOnboardingCompleted();
      if (!active) return;
      if (!done) {
        router.replace('/onboarding');
        return;
      }
      const restored = await restoreSession(http);
      if (!active) return;
      if (restored.networkError) {
        setNetworkError(true);
        setReady(true);
        return;
      }
      if (!restored.user) {
        router.replace('/sign-in');
        return;
      }
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const loadNearbyShifts = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await http.request<{ shifts: NearbyShift[] }>(
        '/api/v1/shifts/nearby?lat=22.5726&lng=88.4320',
      );
      setShifts(res.shifts);
      setNetworkError(false);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401 && !retryAttemptedRef.current) {
        retryAttemptedRef.current = true;
        const refreshed = await refreshSession();
        if (refreshed) {
          http.setToken(refreshed.accessToken);
          try {
            const res = await http.request<{ shifts: NearbyShift[] }>(
              '/api/v1/shifts/nearby?lat=22.5726&lng=88.4320',
            );
            setShifts(res.shifts);
            setNetworkError(false);
            return;
          } catch {
            // Fall through to session invalidation below.
          }
        }
        await goToSignIn();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load shifts');
    } finally {
      setLoading(false);
    }
  }, [goToSignIn]);

  useEffect(() => {
    if (!ready || networkError) return;
    void loadNearbyShifts();
  }, [ready, networkError, loadNearbyShifts]);

  async function handleClaim(shiftId: string) {
    setError(null);
    try {
      await http.request(`/api/v1/shifts/${shiftId}/claim`, { method: 'POST' });
      await loadNearbyShifts();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        const refreshed = await refreshSession();
        if (refreshed) {
          http.setToken(refreshed.accessToken);
          try {
            await http.request(`/api/v1/shifts/${shiftId}/claim`, { method: 'POST' });
            await loadNearbyShifts();
            return;
          } catch {
            // Fall through to invalidation below.
          }
        }
        await goToSignIn();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to claim shift');
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await logoutSession(http);
      router.replace('/sign-in');
    } finally {
      setSigningOut(false);
    }
  }

  if (!ready) {
    return (
      <View
        style={[
          mobileStyles.safeArea,
          {
            justifyContent: 'center',
            alignItems: 'center',
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}
      >
        <ActivityIndicator color={ROZORA_COLORS.primary} />
      </View>
    );
  }

  if (networkError) {
    return (
      <View
        style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}
      >
        <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
          <Text style={MOBILE_TYPOGRAPHY.heading}>Rozora Worker</Text>
          <Text style={mobileStyles.errorText}>
            Could not reach the server. Your session is saved — check your connection and try again.
          </Text>
          <Pressable
            onPress={() => void loadNearbyShifts()}
            accessibilityRole="button"
            accessibilityLabel="Retry loading shifts"
            style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
          >
            <Text style={mobileStyles.buttonTextLight}>Retry</Text>
          </Pressable>
          <Pressable
            onPress={handleSignOut}
            disabled={signingOut}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            accessibilityState={{ disabled: signingOut }}
            style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
          >
            <Text style={mobileStyles.buttonTextDark}>
              {signingOut ? 'Signing out...' : 'Sign Out'}
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
        <Text style={MOBILE_TYPOGRAPHY.heading}>Rozora Worker</Text>

        {error && <Text style={mobileStyles.errorText}>{error}</Text>}

        {loading && <ActivityIndicator color={ROZORA_COLORS.primary} />}

        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <Link href="/kyc" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open KYC verification"
                style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
              >
                <Text style={mobileStyles.buttonTextDark}>KYC</Text>
              </Pressable>
            </Link>
            <Link href="/attendance" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open attendance check-in"
                style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
              >
                <Text style={mobileStyles.buttonTextDark}>Attendance</Text>
              </Pressable>
            </Link>
            <Link href="/earnings" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open earnings and payouts"
                style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
              >
                <Text style={mobileStyles.buttonTextDark}>Earnings</Text>
              </Pressable>
            </Link>
          </View>

          <Link href="/onboarding" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open welcome and permissions guide"
              style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
            >
              <Text style={mobileStyles.buttonTextDark}>Welcome &amp; Permissions Guide</Text>
            </Pressable>
          </Link>

          {shifts.length === 0 && !loading && (
            <Text style={mobileStyles.successText}>No nearby shifts right now. Pull to retry.</Text>
          )}

          {shifts.map((s) => (
            <View key={s.id} style={mobileStyles.card}>
              <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{s.title}</Text>
              <Text
                style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular, { marginVertical: 4 }]}
              >
                ₹{(s.hourlyWagePaise / 100).toFixed(2)}/hr • {s.slotsFilled}/{s.slotsTotal} filled
              </Text>
              <Pressable
                onPress={() => void handleClaim(s.id)}
                accessibilityRole="button"
                accessibilityLabel={`Claim ${s.title}`}
                style={[mobileStyles.buttonBase, mobileStyles.successButton, { marginTop: 8 }]}
              >
                <Text style={mobileStyles.buttonTextLight}>Claim Shift</Text>
              </Pressable>
            </View>
          ))}

          <Pressable
            onPress={handleSignOut}
            disabled={signingOut}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            accessibilityState={{ disabled: signingOut }}
            style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
          >
            <Text style={mobileStyles.buttonTextDark}>
              {signingOut ? 'Signing out...' : 'Sign Out'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
