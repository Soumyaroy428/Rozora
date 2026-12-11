import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { MOBILE_TYPOGRAPHY, mobileStyles } from '../theme';

/**
 * Nearby shifts feed (CP-63).
 *
 * Renders only verified backend fields from `GET /api/v1/shifts/nearby`
 * (`DiscoveryService.NearbyShiftDto`): store, role, hourly/total paise,
 * PostGIS distance, slots remaining, and start/end times. Loading shows
 * skeleton cards, empty shows an honest no-results state, and errors render
 * above the list with a retry action — nothing is fabricated. Pull-to-refresh
 * is owned by the parent ScrollView (`refreshing`/`onRefresh` props).
 */
export interface NearbyShiftDto {
  id: string;
  storeId: string;
  storeName: string;
  hubSlug: string;
  title: string;
  roleCategory: string;
  minTrustTier: number;
  microSop?: unknown;
  startTime: string;
  endTime: string;
  hourlyWagePaise: number;
  totalWagePaise: number;
  distanceMeters: number;
  slotsRemaining: number;
}

export type ShiftSortKey = 'soonest' | 'nearest' | 'highestPay';

export const SHIFT_SORT_OPTIONS: Array<{ key: ShiftSortKey; label: string }> = [
  { key: 'soonest', label: 'Soonest' },
  { key: 'nearest', label: 'Nearest' },
  { key: 'highestPay', label: 'Highest pay' },
];

interface NearbyShiftsFeedProps {
  shifts: NearbyShiftDto[];
  loading: boolean;
  error: string | null;
  claimingId: string | null;
  roleOptions: string[];
  selectedRole: string | null;
  radiusKm: number;
  excludeConflicts: boolean;
  sortKey: ShiftSortKey;
  onSelectRole: (role: string | null) => void;
  onSelectRadius: (radiusKm: number) => void;
  onToggleConflicts: () => void;
  onSelectSort: (sortKey: ShiftSortKey) => void;
  onClearFilters: () => void;
  onRetry: () => void;
  onClaim: (shiftId: string) => void;
  onViewDetails: (shift: NearbyShiftDto) => void;
}

const RADIUS_OPTIONS = [2, 5, 10] as const;

function chipStyle(selected: boolean) {
  return [
    mobileStyles.buttonBase,
    selected ? mobileStyles.primaryButton : mobileStyles.secondaryButton,
    { paddingHorizontal: 14 },
  ];
}

function chipTextStyle(selected: boolean) {
  return selected ? mobileStyles.buttonTextLight : mobileStyles.buttonTextDark;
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
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function ShiftSkeleton() {
  return (
    <View style={[mobileStyles.card, { gap: 10, opacity: 0.65 }]} aria-hidden={true}>
      <View style={{ height: 18, width: '55%', borderRadius: 6, backgroundColor: '#e2e8f0' }} />
      <View style={{ height: 14, width: '75%', borderRadius: 6, backgroundColor: '#e2e8f0' }} />
      <View style={{ height: 14, width: '45%', borderRadius: 6, backgroundColor: '#e2e8f0' }} />
    </View>
  );
}

export function NearbyShiftsFeed({
  shifts,
  loading,
  error,
  claimingId,
  roleOptions,
  selectedRole,
  radiusKm,
  excludeConflicts,
  sortKey,
  onSelectRole,
  onSelectRadius,
  onToggleConflicts,
  onSelectSort,
  onClearFilters,
  onRetry,
  onClaim,
  onViewDetails,
}: NearbyShiftsFeedProps) {
  const hasActiveFilters = selectedRole !== null || radiusKm !== 5 || !excludeConflicts;
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Nearby shifts</Text>
        <Pressable
          onPress={onRetry}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Refresh nearby shifts"
          accessibilityState={{ disabled: loading }}
          style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
        >
          <Text style={mobileStyles.buttonTextDark}>{loading ? 'Refreshing...' : 'Refresh'}</Text>
        </Pressable>
      </View>

      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Pressable
            onPress={() => onSelectRole(null)}
            accessibilityRole="button"
            accessibilityLabel="Show all roles"
            accessibilityState={{ selected: selectedRole === null }}
            style={chipStyle(selectedRole === null)}
          >
            <Text style={chipTextStyle(selectedRole === null)}>All roles</Text>
          </Pressable>
          {roleOptions.map((role) => (
            <Pressable
              key={role}
              onPress={() => onSelectRole(role)}
              accessibilityRole="button"
              accessibilityLabel={`Filter by role ${role}`}
              accessibilityState={{ selected: selectedRole === role }}
              style={chipStyle(selectedRole === role)}
            >
              <Text style={chipTextStyle(selectedRole === role)}>{role}</Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Text style={MOBILE_TYPOGRAPHY.muted}>Within</Text>
          {RADIUS_OPTIONS.map((radius) => (
            <Pressable
              key={radius}
              onPress={() => onSelectRadius(radius)}
              accessibilityRole="button"
              accessibilityLabel={`Within ${radius} kilometres`}
              accessibilityState={{ selected: radiusKm === radius }}
              style={chipStyle(radiusKm === radius)}
            >
              <Text style={chipTextStyle(radiusKm === radius)}>{radius} km</Text>
            </Pressable>
          ))}
          <Pressable
            onPress={onToggleConflicts}
            accessibilityRole="button"
            accessibilityLabel="Hide shifts that clash with your timetable"
            accessibilityState={{ selected: excludeConflicts }}
            style={chipStyle(excludeConflicts)}
          >
            <Text style={chipTextStyle(excludeConflicts)}>
              {excludeConflicts ? 'Hide clashes: On' : 'Hide clashes: Off'}
            </Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Text style={MOBILE_TYPOGRAPHY.muted}>Sort</Text>
          {SHIFT_SORT_OPTIONS.map((option) => (
            <Pressable
              key={option.key}
              onPress={() => onSelectSort(option.key)}
              accessibilityRole="button"
              accessibilityLabel={`Sort by ${option.label}`}
              accessibilityState={{ selected: sortKey === option.key }}
              style={chipStyle(sortKey === option.key)}
            >
              <Text style={chipTextStyle(sortKey === option.key)}>{option.label}</Text>
            </Pressable>
          ))}
          {hasActiveFilters && (
            <Pressable
              onPress={onClearFilters}
              accessibilityRole="button"
              accessibilityLabel="Clear all filters"
              style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
            >
              <Text style={mobileStyles.buttonTextDark}>Clear</Text>
            </Pressable>
          )}
        </View>
      </View>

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
            onPress={onRetry}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Retry loading nearby shifts"
            accessibilityState={{ disabled: loading }}
            style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
          >
            <Text style={mobileStyles.buttonTextLight}>Retry</Text>
          </Pressable>
        </View>
      )}

      {loading && shifts.length === 0 && (
        <>
          <ShiftSkeleton />
          <ShiftSkeleton />
          <ActivityIndicator color="#0f766e" accessibilityLabel="Loading nearby shifts" />
        </>
      )}

      {!loading && !error && shifts.length === 0 && (
        <Text style={mobileStyles.successText}>
          {hasActiveFilters
            ? 'No shifts match your filters right now. Try a wider radius or Clear filters.'
            : 'No shifts near your current location right now. Pull down or tap Refresh to check again.'}
        </Text>
      )}

      {shifts.map((shift) => {
        const busy = claimingId === shift.id;
        return (
          <View key={shift.id} style={mobileStyles.card}>
            <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{shift.title}</Text>
            <Text style={[MOBILE_TYPOGRAPHY.muted, { marginTop: 2 }]}>
              {shift.storeName} • {shift.roleCategory}
            </Text>
            <Text
              style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular, { marginVertical: 4 }]}
            >
              {formatPaise(shift.hourlyWagePaise)}/hr • {formatPaise(shift.totalWagePaise)} total •{' '}
              {formatDistance(shift.distanceMeters)} away • {shift.slotsRemaining} slot
              {shift.slotsRemaining === 1 ? '' : 's'} left
            </Text>
            <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
              {formatShiftTime(shift.startTime)} – {formatShiftTime(shift.endTime)}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Pressable
                onPress={() => onClaim(shift.id)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={`Claim ${shift.title} at ${shift.storeName}`}
                accessibilityState={{ disabled: busy }}
                style={[
                  mobileStyles.buttonBase,
                  mobileStyles.successButton,
                  { flex: 1 },
                  busy && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextLight}>
                  {busy ? 'Claiming...' : 'Claim Shift'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onViewDetails(shift)}
                accessibilityRole="button"
                accessibilityLabel={`View details for ${shift.title} at ${shift.storeName}`}
                style={[mobileStyles.buttonBase, mobileStyles.secondaryButton, { flex: 1 }]}
              >
                <Text style={mobileStyles.buttonTextDark}>View Details</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </View>
  );
}
