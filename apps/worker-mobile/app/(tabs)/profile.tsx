import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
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
import { notifySessionInvalidated } from '../../src/lib/session';
import { MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

/**
 * Backend contract (`server/api/src/routes/me.ts`), verified before wiring:
 * - `GET /api/v1/me` -> `{ user: { id, role, phone, fullName, kycStatus } }`
 * - `PATCH /api/v1/me` `{ fullName }` where fullName = trim, min 2, max 120.
 * Only `fullName` is editable; phone, role and KYC status are server-owned
 * read-only fields (KYC detail flows belong to CP-57+).
 */
const profileFormSchema = z.object({
  fullName: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

interface MeResponse {
  user: SessionUser & { fullName: string | null };
}

export default function WorkerProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [user, setUser] = useState<MeResponse['user'] | null>(null);
  const [loading, setLoading] = useState(true);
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

  const fullNameError = form.formState.errors.fullName?.message;
  const busy = loading || saving;

  return (
    <View style={[mobileStyles.safeArea, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={mobileStyles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={MOBILE_TYPOGRAPHY.title}>My Profile</Text>

          {loading && <ActivityIndicator color={ROZORA_COLORS.primary} />}

          {error && (
            <Text
              style={mobileStyles.errorText}
              accessibilityLabel={`Error: ${error}`}
              accessibilityLiveRegion="polite"
            >
              {error}
            </Text>
          )}
          {successMsg && (
            <Text
              style={mobileStyles.successText}
              accessibilityLabel={successMsg}
              accessibilityLiveRegion="polite"
            >
              {successMsg}
            </Text>
          )}

          {user && (
            <View style={{ gap: 12 }}>
              <View style={[mobileStyles.card, { gap: 6 }]}>
                <Text style={MOBILE_TYPOGRAPHY.muted}>Phone</Text>
                <Text style={[MOBILE_TYPOGRAPHY.body, MOBILE_TYPOGRAPHY.tabular]}>
                  {user.phone}
                </Text>
                <Text style={MOBILE_TYPOGRAPHY.muted}>Role</Text>
                <Text style={MOBILE_TYPOGRAPHY.body}>{user.role}</Text>
                <Text style={MOBILE_TYPOGRAPHY.muted}>KYC status</Text>
                <Text style={MOBILE_TYPOGRAPHY.body}>{user.kycStatus}</Text>
              </View>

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
                    textContentType="name"
                    maxLength={120}
                    returnKeyType="done"
                    editable={!busy}
                    accessibilityLabel="Full name"
                    accessibilityHint="Your name as it should appear on bookings and payouts"
                    style={mobileStyles.input}
                    onSubmitEditing={form.handleSubmit(handleSave)}
                  />
                )}
              />
              {fullNameError && (
                <Text
                  style={mobileStyles.errorText}
                  accessibilityLabel={fullNameError}
                  accessibilityLiveRegion="polite"
                >
                  {fullNameError}
                </Text>
              )}

              <Pressable
                onPress={form.handleSubmit(handleSave)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Save profile"
                accessibilityState={{ disabled: busy }}
                style={[
                  mobileStyles.buttonBase,
                  mobileStyles.primaryButton,
                  busy && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextLight}>
                  {saving ? 'Saving...' : 'Save Profile'}
                </Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
