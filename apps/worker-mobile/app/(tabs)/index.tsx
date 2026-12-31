import { Link, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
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
import { claimShift, describeClaimError } from '../../src/lib/booking';
import {
  NearbyShiftsFeed,
  type NearbyShiftDto,
  type ShiftSortKey,
} from '../../src/components/NearbyShiftsFeed';
import { getOnboardingCompleted } from '../../src/lib/onboarding';
import { subscribeToSessionInvalidation } from '../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

import { API_BASE } from '../../src/lib/env';
const http = new HttpClient(API_BASE);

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

/**
 * Worker home / dashboard (CP-61); feed extracted in CP-63.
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
  const navigation = useNavigation();
  const [ready, setReady] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [user, setUser] = useState<MeUser | null>(null);
  const [locationState, setLocationState] = useState<LocationState>({ kind: 'idle' });
  const [shifts, setShifts] = useState<NearbyShiftDto[]>([]);
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [radiusKm, setRadiusKm] = useState(5);
  const [excludeConflicts, setExcludeConflicts] = useState(true);
  const [sortKey, setSortKey] = useState<ShiftSortKey>('soonest');
  const [loading, setLoading] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);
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
      try {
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
      } catch {
        if (active) {
          setNetworkError(true);
          setReady(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const loadNearbyShifts = useCallback(async () => {
    if (locationState.kind !== 'ready') return;
    setError(null);
    setLoading(true);
    const params = new URLSearchParams({
      lat: String(locationState.lat),
      lng: String(locationState.lng),
      radiusKm: String(radiusKm),
      excludeClassConflicts: String(excludeConflicts),
    });
    if (selectedRole) params.set('roleCategory', selectedRole);
    const query = params.toString();
    try {
      const res = await http.request<{ shifts: NearbyShiftDto[] }>(
        `/api/v1/shifts/nearby?${query}`,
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
            const res = await http.request<{ shifts: NearbyShiftDto[] }>(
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
  }, [goToSignIn, locationState, radiusKm, excludeConflicts, selectedRole]);

  const loadOpenShifts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await http.request<{ shifts: NearbyShiftDto[] }>('/api/v1/shifts/open');
      setShifts(res.shifts);
      setNetworkError(false);
      setError(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        // Backend /open endpoint not yet deployed; show honest Coming Soon state.
        setShifts([]);
        return;
      }
      if (err instanceof ApiClientError && err.status === 401 && !retryAttemptedRef.current) {
        retryAttemptedRef.current = true;
        const refreshed = await refreshSession();
        if (refreshed) {
          http.setToken(refreshed.accessToken);
          try {
            const res = await http.request<{ shifts: NearbyShiftDto[] }>('/api/v1/shifts/open');
            setShifts(res.shifts);
            setNetworkError(false);
            return;
          } catch {
            // Fall through below
          }
        }
        await goToSignIn();
        return;
      }
      setShifts([]);
    } finally {
      setLoading(false);
    }
  }, [goToSignIn]);

  useEffect(() => {
    if (!ready || networkError) return;
    if (locationState.kind === 'ready') {
      void loadNearbyShifts();
    } else if (locationState.kind !== 'locating') {
      void loadOpenShifts();
    }
  }, [ready, networkError, locationState.kind, loadNearbyShifts, loadOpenShifts]);

  useEffect(() => {
    const titleName = user?.fullName?.trim();
    navigation.setOptions({
      title: titleName ? `Hello, ${titleName}` : 'Rozora Student',
    });
  }, [navigation, user?.fullName]);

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
    if (claimingId) return;
    setError(null);
    setClaimingId(shiftId);
    try {
      await claimShift(http, shiftId);
      await loadNearbyShifts();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await goToSignIn();
        return;
      }
      setError(describeClaimError(err));
    } finally {
      setClaimingId(null);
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
          <Text style={MOBILE_TYPOGRAPHY.heading}>Rozora Student</Text>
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

  // Role chips come from shifts already returned (no invented categories).
  // Sorting is client-side over those DTOs — the backend nearby endpoint has
  // no sort parameter (fixed start-time/distance order server-side).
  const roleOptions = Array.from(new Set(shifts.map((shift) => shift.roleCategory))).sort();
  const visibleShifts = [...shifts].sort((a, b) => {
    if (sortKey === 'nearest') return a.distanceMeters - b.distanceMeters;
    if (sortKey === 'highestPay') return b.hourlyWagePaise - a.hourlyWagePaise;
    return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
  });

  function handleClearFilters() {
    setSelectedRole(null);
    setRadiusKm(5);
    setExcludeConflicts(true);
    setSortKey('soonest');
  }

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView
        contentContainerStyle={mobileStyles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={() =>
              void (locationState.kind === 'ready' ? loadNearbyShifts() : loadOpenShifts())
            }
            colors={[ROZORA_COLORS.primary]}
            tintColor={ROZORA_COLORS.primary}
          />
        }
      >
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

          {locationState.kind !== 'ready' && visibleShifts.length === 0 ? (
            <View
              style={[mobileStyles.card, { gap: 12, alignItems: 'center', paddingVertical: 22 }]}
            >
              <Text style={{ fontSize: 32 }} accessibilityElementsHidden>
                🕒
              </Text>
              <View
                style={{
                  backgroundColor: '#FFF1E6',
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                }}
              >
                <Text style={{ color: '#D95B00', fontSize: 12, fontWeight: '800' }}>
                  COMING SOON
                </Text>
              </View>
              <Text style={[MOBILE_TYPOGRAPHY.cardTitle, { textAlign: 'center' }]}>
                No shifts available right now
              </Text>
              <Text style={[MOBILE_TYPOGRAPHY.muted, { textAlign: 'center', lineHeight: 20 }]}>
                New employer shifts will appear here as soon as stores post them. Pull down to
                refresh, or enable location to see shifts nearest to you.
              </Text>
              <Pressable
                onPress={() => void handleUseCurrentLocation()}
                disabled={locationState.kind === 'locating'}
                accessibilityRole="button"
                accessibilityLabel="Use my current location to find nearby shifts"
                accessibilityState={{ disabled: locationState.kind === 'locating' }}
                style={[
                  mobileStyles.buttonBase,
                  mobileStyles.primaryButton,
                  { alignSelf: 'stretch' },
                  locationState.kind === 'locating' && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextLight}>
                  {locationState.kind === 'locating' ? 'Locating...' : 'Use Current Location'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <NearbyShiftsFeed
              shifts={visibleShifts}
              loading={loading}
              error={null}
              claimingId={claimingId}
              roleOptions={roleOptions}
              selectedRole={selectedRole}
              radiusKm={radiusKm}
              excludeConflicts={excludeConflicts}
              sortKey={sortKey}
              onSelectRole={setSelectedRole}
              onSelectRadius={setRadiusKm}
              onToggleConflicts={() => setExcludeConflicts((prev) => !prev)}
              onSelectSort={setSortKey}
              onClearFilters={handleClearFilters}
              onRetry={() =>
                void (locationState.kind === 'ready' ? loadNearbyShifts() : loadOpenShifts())
              }
              onClaim={(shiftId) => void handleClaim(shiftId)}
              onViewDetails={(shift) =>
                router.push({
                  pathname: '/shifts/[id]',
                  params: { id: shift.id, shift: JSON.stringify(shift) },
                })
              }
            />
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
