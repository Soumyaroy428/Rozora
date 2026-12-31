import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { z } from 'zod';
import { ApiClientError, HttpClient } from '@rozora/api-client';
import {
  clearSessionTokens,
  getAccessToken,
  refreshSession,
  type SessionUser,
} from '../../src/lib/auth';
import { API_BASE } from '../../src/lib/env';
import { notifySessionInvalidated } from '../../src/lib/session';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  ROZORA_COLORS,
  ROZORA_RADII,
  mobileStyles,
} from '../../src/theme';

const http = new HttpClient(API_BASE);

const profileFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

type MeProfileUser = Omit<SessionUser, 'fullName'> & {
  fullName: string | null;
  email?: string | null;
  panVerified?: boolean;
  personalDetailsCompletedAt?: string | null;
  educationCompletedAt?: string | null;
};

interface MeResponse {
  user: MeProfileUser;
}

function getInitials(name?: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RZ';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function formatDisplayPhone(phone?: string | null): string {
  if (!phone || phone.trim().length === 0 || phone.startsWith('email:')) {
    return 'NA';
  }
  return phone;
}

function formatRoleLabel(role?: string): string {
  if (!role) return 'NA';
  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
}

function computeCompletion(user: MeProfileUser): number {
  let done = 0;
  const total = 5;
  if (user.fullName && user.fullName.trim().length >= 2 && user.fullName !== 'Rozora User') done++;
  if (user.personalDetailsCompletedAt) done++;
  if (user.educationCompletedAt) done++;
  if (user.panVerified) done++;
  if (user.kycStatus === 'VERIFIED') done++;
  return Math.round((done / total) * 100);
}

function StatusPill({ label, tone }: { label: string; tone: 'pending' | 'done' | 'danger' }) {
  const bg = tone === 'done' ? '#E6F4F1' : tone === 'danger' ? '#FEE2E2' : '#FFF1E6';
  const fg =
    tone === 'done' ? ROZORA_COLORS.success : tone === 'danger' ? ROZORA_COLORS.danger : '#D95B00';
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      <Text style={[styles.pillText, { color: fg }]}>{label}</Text>
    </View>
  );
}

function ProfileMenuRow({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: string;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${subtitle}`}
      style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.72 }]}
    >
      <Text style={styles.menuIcon} accessibilityElementsHidden>
        {icon}
      </Text>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={styles.menuSubtitle}>{subtitle}</Text>
      </View>
      <Text style={styles.chevron} accessibilityElementsHidden>
        ›
      </Text>
    </Pressable>
  );
}

export default function WorkerProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<MeProfileUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingName, setEditingName] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: { fullName: '' },
    mode: 'onBlur',
  });

  const handleSessionExpired = useCallback(async () => {
    await clearSessionTokens();
    notifySessionInvalidated();
    router.replace('/sign-in');
  }, [router]);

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

  const loadProfile = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await withAuthRetry(() => http.request<MeResponse>('/api/v1/me'));
      setUser(res.user);
      form.reset({ fullName: res.user.fullName ?? '' });
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [form, handleSessionExpired, withAuthRetry]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function handleSave(values: ProfileFormValues) {
    if (saving) return;
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const res = await withAuthRetry(() =>
        http.request<MeResponse>('/api/v1/me', {
          method: 'PATCH',
          body: JSON.stringify({ fullName: values.fullName }),
        }),
      );
      setUser(res.user);
      form.reset({ fullName: res.user.fullName ?? values.fullName });
      setEditingName(false);
      setSuccessMsg('Profile updated.');
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await clearSessionTokens();
    notifySessionInvalidated();
    router.replace('/sign-in');
  }

  const fullNameError = form.formState.errors.fullName?.message;
  const busy = loading || saving;
  const workerCode = user?.id ? `RZO-${user.id.slice(-6).toUpperCase()}` : 'RZO-XXXXXX';
  const completion = user ? computeCompletion(user) : 0;

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Green Hero Header with Avatar */}
          <View style={styles.hero}>
            <Pressable
              onPress={() => setEditingName((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="Edit profile name"
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>{getInitials(user?.fullName)}</Text>
            </Pressable>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.heroName}>{user?.fullName || 'Rozora Student'}</Text>
              <Text style={styles.heroSub}>
                {formatRoleLabel(user?.role)} · {workerCode}
              </Text>
              <Text style={styles.heroSub}>Profile completion: {completion}%</Text>
            </View>
            <Pressable
              onPress={() => setEditingName((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel="Toggle edit name"
              style={styles.editIconBtn}
            >
              <Text style={{ fontSize: 17, color: '#FFFFFF' }}>✎</Text>
            </Pressable>
          </View>

          <View style={styles.content}>
            {loading && <ActivityIndicator color={ROZORA_COLORS.primary} />}

            {error && (
              <Text style={mobileStyles.errorText} accessibilityLiveRegion="polite">
                {error}
              </Text>
            )}
            {successMsg && (
              <Text style={mobileStyles.successText} accessibilityLiveRegion="polite">
                {successMsg}
              </Text>
            )}

            {editingName && user && (
              <View style={[mobileStyles.card, { gap: 10 }]}>
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Edit Full Name</Text>
                <Controller
                  control={form.control}
                  name="fullName"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder="Your full name"
                      placeholderTextColor={ROZORA_COLORS.textMuted}
                      autoComplete="name"
                      maxLength={120}
                      editable={!busy}
                      style={mobileStyles.input}
                      onSubmitEditing={form.handleSubmit(handleSave)}
                    />
                  )}
                />
                {fullNameError && <Text style={mobileStyles.errorText}>{fullNameError}</Text>}
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable
                    onPress={form.handleSubmit(handleSave)}
                    disabled={busy}
                    style={[
                      mobileStyles.buttonBase,
                      mobileStyles.primaryButton,
                      { flex: 1 },
                      busy && { opacity: 0.55 },
                    ]}
                  >
                    <Text style={mobileStyles.buttonTextLight}>
                      {saving ? 'Saving...' : 'Save Name'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setEditingName(false)}
                    style={[mobileStyles.buttonBase, mobileStyles.secondaryButton, { flex: 1 }]}
                  >
                    <Text style={mobileStyles.buttonTextDark}>Cancel</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {user && (
              <>
                {/* Account Info: Mobile (NA if email-only), Email, Role, KYC */}
                <View style={[mobileStyles.card, { gap: 8 }]}>
                  <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Account details</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Mobile</Text>
                    <Text style={[styles.detailValue, MOBILE_TYPOGRAPHY.tabular]}>
                      {formatDisplayPhone(user.phone)}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Email</Text>
                    <Text style={styles.detailValue}>{user.email?.trim() || 'NA'}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Role</Text>
                    <Text style={styles.detailValue}>{formatRoleLabel(user.role)}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>KYC Status</Text>
                    <StatusPill
                      label={
                        user.kycStatus === 'VERIFIED'
                          ? 'Verified'
                          : user.kycStatus === 'REJECTED'
                            ? 'Rejected'
                            : 'Pending'
                      }
                      tone={
                        user.kycStatus === 'VERIFIED'
                          ? 'done'
                          : user.kycStatus === 'REJECTED'
                            ? 'danger'
                            : 'pending'
                      }
                    />
                  </View>
                </View>

                {/* Verification Overview */}
                <View style={[mobileStyles.card, { gap: 10 }]}>
                  <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Verification overview</Text>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailValue}>KYC verification</Text>
                    <StatusPill
                      label={
                        user.kycStatus === 'VERIFIED'
                          ? 'Verified'
                          : user.kycStatus === 'REJECTED'
                            ? 'Rejected'
                            : 'Pending'
                      }
                      tone={
                        user.kycStatus === 'VERIFIED'
                          ? 'done'
                          : user.kycStatus === 'REJECTED'
                            ? 'danger'
                            : 'pending'
                      }
                    />
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailValue}>Education verification</Text>
                    <StatusPill
                      label={user.educationCompletedAt ? 'Done' : 'Pending'}
                      tone={user.educationCompletedAt ? 'done' : 'pending'}
                    />
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailValue}>Induction</Text>
                    <StatusPill label="Pending" tone="pending" />
                  </View>
                </View>

                {/* Navigation List matching reference */}
                <View style={[mobileStyles.card, { paddingVertical: 6, paddingHorizontal: 12 }]}>
                  <ProfileMenuRow
                    icon="👤"
                    title="Personal Information"
                    subtitle="Name, phone, email and address"
                    onPress={() =>
                      router.push({ pathname: '/(tabs)/kyc', params: { section: 'personal' } })
                    }
                  />
                  <ProfileMenuRow
                    icon="🛡"
                    title="Identity & Verification"
                    subtitle="Documents and KYC status"
                    onPress={() =>
                      router.push({ pathname: '/(tabs)/kyc', params: { section: 'identity' } })
                    }
                  />
                  <ProfileMenuRow
                    icon="🎓"
                    title="Education & Qualification"
                    subtitle="Academic and qualification details"
                    onPress={() =>
                      router.push({ pathname: '/(tabs)/kyc', params: { section: 'education' } })
                    }
                  />
                  <ProfileMenuRow
                    icon="📖"
                    title="Induction & Eligibility"
                    subtitle="Training and work eligibility"
                    onPress={() =>
                      router.push({ pathname: '/(tabs)/kyc', params: { section: 'induction' } })
                    }
                  />
                  <ProfileMenuRow
                    icon="💳"
                    title="Payment Information"
                    subtitle="PAN, UPI and payout settings"
                    onPress={() =>
                      router.push({ pathname: '/(tabs)/kyc', params: { section: 'payout' } })
                    }
                  />
                  <ProfileMenuRow
                    icon="🔔"
                    title="Notifications"
                    subtitle="Alerts and preferences"
                    onPress={() => router.push('/(tabs)/notifications')}
                  />
                  <ProfileMenuRow
                    icon="ℹ"
                    title="Help & Support"
                    subtitle="Onboarding guide and assistance"
                    onPress={() => router.push('/onboarding')}
                  />
                  <ProfileMenuRow
                    icon="🔒"
                    title="Privacy & Data Deletion"
                    subtitle="View policy or request account deletion"
                    onPress={() => {
                      const privacyUrl = process.env.EXPO_PUBLIC_PRIVACY_URL;
                      const target = privacyUrl
                        ? privacyUrl
                        : 'mailto:rozora2026@gmail.com?subject=Privacy%20%2F%20Account%20Deletion%20-%20Rozora%20Student';
                      void Linking.openURL(target);
                    }}
                  />
                </View>

                <Pressable
                  onPress={() => void handleLogout()}
                  accessibilityRole="button"
                  accessibilityLabel="Logout"
                  style={styles.logoutBtn}
                >
                  <Text style={styles.logoutText}>Logout</Text>
                </Pressable>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: ROZORA_COLORS.primary,
    paddingHorizontal: 18,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E6F4F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: ROZORA_COLORS.primary,
  },
  heroName: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.88)',
  },
  editIconBtn: {
    minWidth: MOBILE_TOUCH_TARGET_DP,
    minHeight: MOBILE_TOUCH_TARGET_DP,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 16,
    gap: 14,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 2,
  },
  detailLabel: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 14,
  },
  detailValue: {
    ...MOBILE_TYPOGRAPHY.body,
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: ROZORA_RADII.full,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: MOBILE_TOUCH_TARGET_DP + 6,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: ROZORA_COLORS.border,
  },
  menuIcon: {
    fontSize: 18,
    width: 26,
    textAlign: 'center',
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ROZORA_COLORS.text,
  },
  menuSubtitle: {
    fontSize: 12,
    color: ROZORA_COLORS.textMuted,
  },
  chevron: {
    fontSize: 22,
    color: ROZORA_COLORS.textMuted,
  },
  logoutBtn: {
    minHeight: MOBILE_TOUCH_TARGET_DP,
    borderRadius: ROZORA_RADII.full,
    borderWidth: 1.5,
    borderColor: ROZORA_COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  logoutText: {
    color: ROZORA_COLORS.danger,
    fontSize: 15,
    fontWeight: '700',
  },
});
