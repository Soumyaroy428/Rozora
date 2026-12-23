import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HttpClient } from '@rozora/api-client';
import { clearSessionTokens, getAccessToken, refreshSession } from '../src/lib/auth';
import { API_BASE } from '../src/lib/env';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  ROZORA_COLORS,
  ROZORA_RADII,
  mobileStyles,
} from '../src/theme';

const http = new HttpClient(API_BASE);

interface ManageProfileUser {
  fullName?: string;
  kycStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  panVerified?: boolean;
  personalDetailsCompletedAt?: string | null;
  educationCompletedAt?: string | null;
}

interface MenuRowProps {
  icon: string;
  title: string;
  badge?: { label: string; tone: 'pending' | 'done' | 'danger' | 'neutral' };
  onPress: () => void;
}

function MenuRow({ icon, title, badge, onPress }: MenuRowProps) {
  const badgeStyle =
    badge?.tone === 'done'
      ? styles.badgeDone
      : badge?.tone === 'danger'
        ? styles.badgeDanger
        : badge?.tone === 'neutral'
          ? styles.badgeNeutral
          : styles.badgePending;
  const badgeTextStyle =
    badge?.tone === 'neutral' ? styles.badgeTextNeutral : styles.badgeTextLight;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${title}, ${badge.label}` : title}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Text style={styles.rowIcon} accessibilityElementsHidden>
        {icon}
      </Text>
      <Text style={styles.rowTitle}>{title}</Text>
      {badge && (
        <View style={[styles.badge, badgeStyle]}>
          <Text style={badgeTextStyle}>{badge.label}</Text>
        </View>
      )}
      <Text style={styles.chevron} accessibilityElementsHidden>
        ›
      </Text>
    </Pressable>
  );
}

export default function ManageProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<ManageProfileUser | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getAccessToken();
      if (!token) {
        router.replace('/sign-in');
        return;
      }
      http.setToken(token);
      let res: { user: ManageProfileUser };
      try {
        res = await http.request<{ user: ManageProfileUser }>('/api/v1/me');
      } catch {
        const refreshed = await refreshSession();
        if (!refreshed?.accessToken) {
          router.replace('/sign-in');
          return;
        }
        http.setToken(refreshed.accessToken);
        res = await http.request<{ user: ManageProfileUser }>('/api/v1/me');
      }
      setUser(res.user);
    } catch {
      // Keep rows accessible even if status fetch fails temporarily
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleLogout() {
    await clearSessionTokens();
    router.replace('/sign-in');
  }

  const personalBadge = user?.personalDetailsCompletedAt
    ? ({ label: 'Done', tone: 'done' } as const)
    : ({ label: 'Pending', tone: 'pending' } as const);
  const educationBadge = user?.educationCompletedAt
    ? ({ label: 'Done', tone: 'done' } as const)
    : ({ label: 'Pending', tone: 'pending' } as const);
  const payoutBadge = user?.panVerified
    ? ({ label: 'PAN OK', tone: 'done' } as const)
    : ({ label: 'Pending', tone: 'pending' } as const);
  const kycBadge =
    user?.kycStatus === 'VERIFIED'
      ? ({ label: 'Verified', tone: 'done' } as const)
      : user?.kycStatus === 'REJECTED'
        ? ({ label: 'Rejected', tone: 'danger' } as const)
        : ({ label: 'Pending', tone: 'pending' } as const);

  return (
    <View
      style={[
        mobileStyles.safeArea,
        {
          backgroundColor: '#FFF5E8',
          paddingBottom: insets.bottom,
        },
      ]}
    >
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {loading && <ActivityIndicator color={ROZORA_COLORS.primary} />}

        <View style={styles.section}>
          <MenuRow
            icon="👤"
            title="Personal Details & DigiLocker"
            badge={personalBadge}
            onPress={() =>
              router.push({ pathname: '/(tabs)/kyc', params: { section: 'personal' } })
            }
          />
          <MenuRow
            icon="🎓"
            title="Education & Academic Details"
            badge={educationBadge}
            onPress={() =>
              router.push({ pathname: '/(tabs)/kyc', params: { section: 'education' } })
            }
          />
          <MenuRow
            icon="🛡"
            title="KYC Verification (Aadhaar)"
            badge={kycBadge}
            onPress={() =>
              router.push({ pathname: '/(tabs)/kyc', params: { section: 'identity' } })
            }
          />
          <MenuRow
            icon="🏦"
            title="PAN / Bank & UPI Accounts"
            badge={payoutBadge}
            onPress={() => router.push({ pathname: '/(tabs)/kyc', params: { section: 'payout' } })}
          />
          <MenuRow
            icon="📋"
            title="Final Review & Submit"
            badge={user?.kycStatus === 'VERIFIED' ? { label: 'Verified', tone: 'done' } : undefined}
            onPress={() => router.push({ pathname: '/(tabs)/kyc', params: { section: 'confirm' } })}
          />
          <MenuRow
            icon="🚪"
            title="Induction Programme"
            badge={{ label: 'Pending', tone: 'pending' }}
            onPress={() =>
              router.push({ pathname: '/(tabs)/kyc', params: { section: 'induction' } })
            }
          />
        </View>

        <Text style={styles.sectionHeading}>Settings</Text>
        <View style={styles.section}>
          <MenuRow
            icon="📷"
            title="Attendance Check-In"
            onPress={() => router.push('/(tabs)/attendance')}
          />
          <MenuRow
            icon="🔔"
            title="Notifications"
            onPress={() => router.push('/(tabs)/notifications')}
          />
          <MenuRow
            icon="🧾"
            title="Attendance History"
            onPress={() => router.push('/(tabs)/attendance-history')}
          />
          <MenuRow
            icon="₹"
            title="Earnings & Payouts"
            onPress={() => router.push('/(tabs)/earnings')}
          />
          <MenuRow icon="⚙" title="My Profile" onPress={() => router.push('/(tabs)/profile')} />
          <MenuRow
            icon="ℹ"
            title="Help / Onboarding Guide"
            onPress={() => router.push('/onboarding')}
          />
          <MenuRow icon="↪" title="Logout" onPress={() => void handleLogout()} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  section: {
    gap: 10,
  },
  sectionHeading: {
    ...MOBILE_TYPOGRAPHY.cardTitle,
    fontSize: 17,
    marginTop: 6,
    marginBottom: 2,
    paddingHorizontal: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: MOBILE_TOUCH_TARGET_DP + 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: ROZORA_RADII.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EFE4D6',
  },
  rowPressed: {
    opacity: 0.78,
  },
  rowIcon: {
    fontSize: 18,
    width: 26,
    textAlign: 'center',
  },
  rowTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: ROZORA_COLORS.text,
  },
  badge: {
    borderRadius: ROZORA_RADII.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgePending: {
    backgroundColor: '#FF5A00',
  },
  badgeDone: {
    backgroundColor: ROZORA_COLORS.success,
  },
  badgeDanger: {
    backgroundColor: ROZORA_COLORS.danger,
  },
  badgeNeutral: {
    backgroundColor: '#FFF3C4',
  },
  badgeTextLight: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  badgeTextNeutral: {
    color: ROZORA_COLORS.text,
    fontSize: 12,
    fontWeight: '700',
  },
  chevron: {
    fontSize: 22,
    color: ROZORA_COLORS.textMuted,
    marginLeft: 2,
  },
});
