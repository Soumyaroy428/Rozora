import { Link, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getCurrentPositionOnce } from '../../src/lib/location';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import {
  clearSessionTokens,
  logoutSession,
  refreshSession,
  restoreSession,
  type SessionUser,
} from '../../src/lib/auth';
import { getOnboardingCompleted } from '../../src/lib/onboarding';
import { subscribeToSessionInvalidation } from '../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

/** Verified `GET /api/v1/shifts/nearby` DTO (`DiscoveryService.NearbyShiftDto`). */
interface NearbyShift {
  id: string;
  storeId: string;
  storeName: string;
  hubSlug: string;
  title: string;
  roleCategory: string;
  minTrustTier: number;
  startTime: string;
  endTime: string;
  hourlyWagePaise: number;
  totalWagePaise: number;
  distanceMeters: number;
  slotsRemaining: number;
}

interface MeUser {
  id: string;
  phone: string;
  role: string;
  kycStatus: SessionUser['kycStatus'];
  fullName: string | null;
}

type LocationState =
  | { kind: 'idle' }
  | { kind: 'locating' }
  | { kind: 'ready'; lat: number; lng: number }
  | { kind: 'denied' }
  | { kind: 'unavailable' };

const KYC_BADGE: Record<MeUser['kycStatus'], { label: string; color: string }> = {
  PENDING: { label: 'KYC pending', color: ROZORA_COLORS.warning },
  VERIFIED: { label: 'KYC verified', color: ROZORA_COLORS.success },
  REJECTED: { label: 'KYC rejected', color: ROZORA_COLORS.danger },
};

function formatPaise(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

function maskPhone(phone: string): string {
  if (phone.length <= 4) return phone;
  return `${phone.slice(0, 3)}••••${phone.slice(-4)}`;
}

function formatShiftTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Worker home / dashboard (CP-61).
 *
 * Session bootstrap (CP-55) unchanged: onboarding gate, then `restoreSession()`
 * validates via `GET /api/v1/me` and refreshes an expired access token. The
 * restored user now also feeds the dashboard header (name, masked phone, KYC
 * badge) — no extra profile fetch. Nearby shifts load only with a real
 * device position: location is read-only here (`getCurrentPositionAsync`
 * without a new permission prompt; prompt UX is CP-62). If permission was
 * never granted or position is unavailable, an honest state is shown instead
 * of the previous hardcoded Kolkata coordinates. Claim keeps the CP-55
 * 401 → refresh-and-retry behaviour.
 */
export default function WorkerHomeScreen() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [user, setUser] = useState<MeUser | null>(null);
  const [locationState, setLocationState] = useState<LocationState>({ kind: 'idle' });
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
      setUser(restored.user as MeUser);
      setReady(true);
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const loadNearbyShifts = useCallback(async () => {
    if (locationState.kind !== 'ready') return;
    setError(null);
    setLoading(true);
    const query = `lat=${locationState.lat}&lng=${locationState.lng}`;
    try {
      const res = await http.request<{ shifts: NearbyShift[] }>(`/api/v1/shifts/nearby?${query}`);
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
              `/api/v1/shifts/nearby?${query}`,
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
  }, [goToSignIn, locationState]);

  useEffect(() => {
    if (!ready || networkError || locationState.kind !== 'ready') return;
    void loadNearbyShifts();
  }, [ready, networkError, locationState.kind, loadNearbyShifts]);

  async function handleUseCurrentLocation() {
    setError(null);
    setLocationState({ kind: 'locating' });
    // User tapped the button after reading why location is needed below, so
    // the system prompt may fire now (CP-62). Single foreground fix only.
    const result = await getCurrentPositionOnce({ requestIfNeeded: true });
    if (result.kind === 'ready') {
      setLocationState({ kind: 'ready', lat: result.position.lat, lng: result.position.lng });
    } else if (result.kind === 'denied') {
      setLocationState({ kind: 'denied' });
    } else {
      setLocationState({ kind: 'unavailable' });
    }
  }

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

  const kycBadge = user ? KYC_BADGE[user.kycStatus] : null;
  const greetingName = user?.fullName?.trim() ? user.fullName : 'Worker';

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
        <Text style={MOBILE_TYPOGRAPHY.heading}>Hello, {greetingName}</Text>
        {user && (
          <Text style={MOBILE_TYPOGRAPHY.muted}>
            {maskPhone(user.phone)} • {user.role}
          </Text>
        )}

        {kycBadge && (
          <View style={[mobileStyles.card, { gap: 6 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: kycBadge.color }}
              />
              <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{kycBadge.label}</Text>
            </View>
            <Text style={MOBILE_TYPOGRAPHY.muted}>
              {user?.kycStatus === 'VERIFIED'
                ? 'You can claim shifts and receive payouts.'
                : 'Complete KYC verification to claim shifts (see the KYC tab).'}
            </Text>
          </View>
        )}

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

          {locationState.kind !== 'ready' ? (
            <View style={[mobileStyles.card, { gap: 10 }]}>
              <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Nearby shifts near you</Text>
              {locationState.kind === 'denied' ? (
                <Text style={MOBILE_TYPOGRAPHY.muted}>
                  Location permission is off, so nearby shifts can&apos;t be loaded yet. Turn on
                  location access for Rozora Worker in Settings, then tap below.
                </Text>
              ) : locationState.kind === 'unavailable' ? (
                <Text style={MOBILE_TYPOGRAPHY.muted}>
                  Your current location isn&apos;t available right now (services off or no
                  position). Enable location services and try again.
                </Text>
              ) : (
                <Text style={MOBILE_TYPOGRAPHY.muted}>
                  Rozora uses your foreground location only when you tap below, to find verified
                  shifts near you. It is never tracked continuously in the background, and the
                  system permission prompt appears only after you tap.
                </Text>
              )}
              <Pressable
                onPress={() => void handleUseCurrentLocation()}
                disabled={locationState.kind === 'locating'}
                accessibilityRole="button"
                accessibilityLabel="Use my current location to find nearby shifts"
                accessibilityState={{ disabled: locationState.kind === 'locating' }}
                style={[
                  mobileStyles.buttonBase,
                  mobileStyles.primaryButton,
                  locationState.kind === 'locating' && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextLight}>
                  {locationState.kind === 'locating' ? 'Locating...' : 'Use Current Location'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Nearby shifts</Text>
                <Pressable
                  onPress={() => void loadNearbyShifts()}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityLabel="Refresh nearby shifts"
                  accessibilityState={{ disabled: loading }}
                  style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
                >
                  <Text style={mobileStyles.buttonTextDark}>
                    {loading ? 'Refreshing...' : 'Refresh'}
                  </Text>
                </Pressable>
              </View>

              {shifts.length === 0 && !loading && (
                <Text style={mobileStyles.successText}>
                  No shifts near your current location right now. Check back soon or try Refresh.
                </Text>
              )}

              {shifts.map((s) => (
                <View key={s.id} style={mobileStyles.card}>
                  <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{s.title}</Text>
                  <Text style={[MOBILE_TYPOGRAPHY.muted, { marginTop: 2 }]}>
                    {s.storeName} • {s.roleCategory}
                  </Text>
                  <Text
                    style={[
                      MOBILE_TYPOGRAPHY.muted,
                      MOBILE_TYPOGRAPHY.tabular,
                      { marginVertical: 4 },
                    ]}
                  >
                    {formatPaise(s.hourlyWagePaise)}/hr • {formatPaise(s.totalWagePaise)} total •{' '}
                    {formatDistance(s.distanceMeters)} away • {s.slotsRemaining} slot
                    {s.slotsRemaining === 1 ? '' : 's'} left
                  </Text>
                  <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                    {formatShiftTime(s.startTime)} – {formatShiftTime(s.endTime)}
                  </Text>
                  <Pressable
                    onPress={() => void handleClaim(s.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Claim ${s.title} at ${s.storeName}`}
                    style={[mobileStyles.buttonBase, mobileStyles.successButton, { marginTop: 8 }]}
                  >
                    <Text style={mobileStyles.buttonTextLight}>Claim Shift</Text>
                  </Pressable>
                </View>
              ))}
            </>
          )}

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
