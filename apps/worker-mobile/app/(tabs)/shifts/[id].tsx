import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import type { NearbyShiftDto } from '../../../src/components/NearbyShiftsFeed';
import { ShiftInstructions } from '../../../src/components/ShiftInstructions';
import { clearSessionTokens } from '../../../src/lib/auth';
import { claimShift, describeClaimError } from '../../../src/lib/booking';
import { openDirections } from '../../../src/lib/navigation';
import { notifySessionInvalidated } from '../../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

/**
 * Shift detail (CP-65).
 *
 * There is NO backend shift-detail endpoint (`GET /api/v1/shifts/:id` does not
 * exist — only `GET /nearby`, employer list/edit/cancel, and worker claim).
 * This screen therefore renders the verified `NearbyShiftDto` already returned
 * by `GET /api/v1/shifts/nearby` and passed via router params — no endpoint is
 * invented and no deep-link refresh is faked. Claim reuses the CP-55 flow:
 * stored access token, one refresh-and-retry on 401, then sign-in. A claimed
 * shift cannot be re-claimed from here; “My shifts” is CP-68.
 */
function parseShiftParam(raw: string | string[] | undefined): NearbyShiftDto | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<NearbyShiftDto>;
    if (typeof parsed.id !== 'string' || typeof parsed.title !== 'string') return null;
    return parsed as NearbyShiftDto;
  } catch {
    return null;
  }
}

function formatPaise(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '—';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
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

export default function ShiftDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ shift?: string | string[] }>();
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [claimed, setClaimed] = useState(false);

  const shift = parseShiftParam(params.shift);

  const handleSessionExpired = useCallback(async () => {
    await clearSessionTokens();
    notifySessionInvalidated();
    router.replace('/sign-in');
  }, [router]);

  async function handleClaimFromDetail() {
    if (!shift || claiming || claimed) return;
    setError(null);
    setClaiming(true);
    try {
      await claimShift(http, shift.id);
      setClaimed(true);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(describeClaimError(err));
    } finally {
      setClaiming(false);
    }
  }

  if (!shift) {
    return (
      <View
        style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}
      >
        <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
          <Text style={MOBILE_TYPOGRAPHY.title}>Shift details</Text>
          <Text style={mobileStyles.errorText}>
            This shift couldn&apos;t be loaded. Go back and open it from Nearby shifts again.
          </Text>
          <Pressable
            onPress={() => router.replace('/(tabs)')}
            accessibilityRole="button"
            accessibilityLabel="Back to nearby shifts"
            style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
          >
            <Text style={mobileStyles.buttonTextLight}>Back to Nearby Shifts</Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  const isFull = shift.slotsRemaining <= 0;

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back to nearby shifts"
          style={[
            mobileStyles.buttonBase,
            mobileStyles.secondaryButton,
            { alignSelf: 'flex-start' },
          ]}
        >
          <Text style={mobileStyles.buttonTextDark}>‹ Back</Text>
        </Pressable>

        <Text style={MOBILE_TYPOGRAPHY.title}>{shift.title}</Text>

        {error && (
          <Text
            style={mobileStyles.errorText}
            accessibilityLabel={`Error: ${error}`}
            accessibilityLiveRegion="polite"
          >
            {error}
          </Text>
        )}
        {claimed && (
          <Text
            style={mobileStyles.successText}
            accessibilityLabel="Shift claimed successfully"
            accessibilityLiveRegion="polite"
          >
            Shift claimed. See it under My Shifts (coming next) and prepare for check-in.
          </Text>
        )}
        {claiming && <ActivityIndicator color={ROZORA_COLORS.primary} />}

        <View style={[mobileStyles.card, { gap: 8 }]}>
          <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{shift.storeName}</Text>
          <Text style={MOBILE_TYPOGRAPHY.muted}>
            {shift.roleCategory} • Zone {shift.hubSlug}
          </Text>
          <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
            {formatDistance(shift.distanceMeters)} away
          </Text>
          <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
            Minimum trust tier: {shift.minTrustTier}
          </Text>
          <Pressable
            onPress={() =>
              void openDirections({ storeName: shift.storeName, hubSlug: shift.hubSlug })
            }
            accessibilityRole="button"
            accessibilityLabel={`Navigate to ${shift.storeName} in your maps app`}
            style={[mobileStyles.buttonBase, mobileStyles.secondaryButton, { marginTop: 6 }]}
          >
            <Text style={mobileStyles.buttonTextDark}>Navigate to Store</Text>
          </Pressable>
          <Text style={MOBILE_TYPOGRAPHY.muted}>
            Opens Google Maps with this store&apos;s location. Street address is confirmed by the
            employer at the store.
          </Text>
        </View>

        <View style={[mobileStyles.card, { gap: 8 }]}>
          <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Schedule &amp; pay</Text>
          <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
            Starts: {formatShiftTime(shift.startTime)}
          </Text>
          <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
            Ends: {formatShiftTime(shift.endTime)}
          </Text>
          <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
            {formatPaise(shift.hourlyWagePaise)}/hr • {formatPaise(shift.totalWagePaise)} total for
            this shift
          </Text>
          <Text
            style={[
              MOBILE_TYPOGRAPHY.muted,
              MOBILE_TYPOGRAPHY.tabular,
              isFull && { color: ROZORA_COLORS.danger, fontWeight: '600' },
            ]}
            accessibilityLabel={
              isFull ? 'This shift is full' : `${shift.slotsRemaining} slots remaining`
            }
          >
            {isFull
              ? 'This shift is full'
              : `${shift.slotsRemaining} slot${shift.slotsRemaining === 1 ? '' : 's'} remaining`}
          </Text>
          <Text style={MOBILE_TYPOGRAPHY.muted}>Status: Open</Text>
        </View>

        <ShiftInstructions microSop={shift.microSop} />

        <Pressable
          onPress={() => void handleClaimFromDetail()}
          disabled={claiming || claimed || isFull}
          accessibilityRole="button"
          accessibilityLabel={isFull ? 'Shift full' : `Claim ${shift.title}`}
          accessibilityState={{ disabled: claiming || claimed || isFull }}
          style={[
            mobileStyles.buttonBase,
            mobileStyles.successButton,
            (claiming || claimed || isFull) && { opacity: 0.55 },
          ]}
        >
          <Text style={mobileStyles.buttonTextLight}>
            {claimed
              ? 'Claimed ✓'
              : isFull
                ? 'Shift Full'
                : claiming
                  ? 'Claiming...'
                  : 'Claim Shift'}
          </Text>
        </Pressable>

        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Details come from your nearby-shifts search. Navigation opens your maps app.
        </Text>
      </ScrollView>
    </View>
  );
}
