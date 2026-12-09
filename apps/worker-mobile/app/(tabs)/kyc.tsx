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
 * KYC status overview (CP-57) + identity document verification (CP-58).
 *
 * Backend contracts (verified in `server/api` before wiring):
 * - `GET /api/v1/me` -> aggregate `kycStatus`: `PENDING` | `VERIFIED` | `REJECTED`.
 * - `POST /api/v1/kyc/aadhaar/verify` `{ referenceId (6-128), fullName (2-120),
 *   dobYear (int 1940-2020) }` -> `{ kycStatus, fullName }`. Errors:
 *   422 `AADHAAR_REJECTED` / `UNDERAGE_WORKER` (server sets REJECTED),
 *   409 `DUPLICATE_AADHAAR`.
 * - `POST /api/v1/kyc/pan/verify` `{ pan: /^[A-Z]{5}[0-9]{4}[A-Z]$/ }` ->
 *   `{ panVerified: true }`. Error: 422 `PAN_REJECTED` (server sets REJECTED).
 *
 * There is NO KYC document file-upload endpoint in the backend (the signed
 * selfie-upload flow is attendance-only), so this screen submits typed OKYC /
 * PAN details through the verified endpoints — no fake upload, no camera or
 * photo-library permission is requested. UPI penny-drop is CP-60 and is not
 * implemented here. Sensitive values are never persisted on-device and are
 * cleared from the form after every submit attempt.
 *
 * DigiLocker handoff (CP-59): no backend DigiLocker endpoint or provider
 * configuration exists yet, so the screen shows an honest "not yet available"
 * card. An "Open DigiLocker" link is rendered only when
 * `EXPO_PUBLIC_DIGILOCKER_URL` is configured; it opens DigiLocker externally,
 * never collects DigiLocker credentials, and never treats the return trip as
 * a government verification result.
 */
type KycStatus = SessionUser['kycStatus'];

interface MeUser {
  id: string;
  phone: string;
  role: string;
  kycStatus: KycStatus;
  fullName: string | null;
}

const STATUS_COPY: Record<KycStatus, { title: string; body: string; accent: string }> = {
  PENDING: {
    title: 'Verification in progress',
    body: 'Your identity verification is being reviewed. Complete the Aadhaar OKYC and PAN steps below if you have not already; UPI verification is a separate later step.',
    accent: ROZORA_COLORS.warning,
  },
  VERIFIED: {
    title: 'KYC verified',
    body: 'Your identity is verified. You can claim shifts and receive payouts.',
    accent: ROZORA_COLORS.success,
  },
  REJECTED: {
    title: 'Verification rejected',
    body: 'Your verification was not approved. Correct the details below and try again.',
    accent: ROZORA_COLORS.danger,
  },
};

const aadhaarFormSchema = z.object({
  referenceId: z.string().trim().min(6).max(128),
  fullName: z.string().trim().min(2).max(120),
  dobYear: z
    .string()
    .regex(/^\d{4}$/, 'Enter a 4-digit birth year')
    .refine((value) => {
      const year = Number.parseInt(value, 10);
      return year >= 1940 && year <= 2020;
    }, 'Birth year must be between 1940 and 2020'),
});

const panFormSchema = z.object({
  pan: z
    .string()
    .trim()
    .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN format'),
});

const upiFormSchema = z.object({
  upiVpa: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/, 'Invalid UPI VPA format')
    .max(100),
});

type AadhaarFormValues = z.infer<typeof aadhaarFormSchema>;
type PanFormValues = z.infer<typeof panFormSchema>;
type UpiFormValues = z.infer<typeof upiFormSchema>;

interface UpiPennyDropResult {
  verified: boolean;
  registeredName: string;
  nameMatchScore: number;
  kycStatus: KycStatus;
}

export default function WorkerKycScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [kycStatus, setKycStatus] = useState<KycStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aadhaarBusy, setAadhaarBusy] = useState(false);
  const [panBusy, setPanBusy] = useState(false);
  const [aadhaarError, setAadhaarError] = useState<string | null>(null);
  const [aadhaarSuccess, setAadhaarSuccess] = useState<string | null>(null);
  const [panError, setPanError] = useState<string | null>(null);
  const [panSuccess, setPanSuccess] = useState<string | null>(null);
  const [upiBusy, setUpiBusy] = useState(false);
  const [upiError, setUpiError] = useState<string | null>(null);
  const [upiResult, setUpiResult] = useState<UpiPennyDropResult | null>(null);

  const aadhaarForm = useForm<AadhaarFormValues>({
    resolver: zodResolver(aadhaarFormSchema),
    defaultValues: { referenceId: '', fullName: '', dobYear: '' },
    mode: 'onBlur',
  });
  const panForm = useForm<PanFormValues>({
    resolver: zodResolver(panFormSchema),
    defaultValues: { pan: '' },
    mode: 'onBlur',
  });
  const upiForm = useForm<UpiFormValues>({
    resolver: zodResolver(upiFormSchema),
    defaultValues: { upiVpa: '' },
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

  const loadStatus = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      const res = await withAuthRetry(() => http.request<{ user: MeUser }>('/api/v1/me'));
      setKycStatus(res.user.kycStatus);
      if (res.user.fullName) {
        aadhaarForm.setValue('fullName', res.user.fullName);
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setError(err instanceof Error ? err.message : 'Failed to load KYC status');
    } finally {
      setLoading(false);
    }
  }, [aadhaarForm, handleSessionExpired, withAuthRetry]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function handleVerifyAadhaar(values: AadhaarFormValues) {
    if (aadhaarBusy) return;
    setAadhaarError(null);
    setAadhaarSuccess(null);
    setAadhaarBusy(true);
    try {
      const res = await withAuthRetry(() =>
        http.request<{ kycStatus: KycStatus; fullName: string }>('/api/v1/kyc/aadhaar/verify', {
          method: 'POST',
          body: JSON.stringify({
            referenceId: values.referenceId.trim(),
            fullName: values.fullName.trim(),
            dobYear: Number.parseInt(values.dobYear, 10),
          }),
        }),
      );
      setAadhaarSuccess(
        `Aadhaar OKYC accepted. Name on file: ${res.fullName}. KYC status: ${res.kycStatus}. Complete PAN and UPI verification below to finish.`,
      );
      await loadStatus();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      if (err instanceof ApiClientError && err.code === 'DUPLICATE_AADHAAR') {
        setAadhaarError('This Aadhaar reference is already linked to another Rozora account.');
      } else if (err instanceof ApiClientError && err.status === 422) {
        setAadhaarError(err.message);
        await loadStatus();
      } else {
        setAadhaarError(
          err instanceof Error ? err.message : 'Aadhaar verification failed. Please retry.',
        );
      }
    } finally {
      aadhaarForm.setValue('referenceId', '');
      setAadhaarBusy(false);
    }
  }

  async function handleVerifyPan(values: PanFormValues) {
    if (panBusy) return;
    setPanError(null);
    setPanSuccess(null);
    setPanBusy(true);
    try {
      await withAuthRetry(() =>
        http.request<{ panVerified: boolean }>('/api/v1/kyc/pan/verify', {
          method: 'POST',
          body: JSON.stringify({ pan: values.pan.trim() }),
        }),
      );
      setPanSuccess(
        'PAN verified by the provider. Your overall KYC status is shown above; complete UPI verification below to finish.',
      );
      await loadStatus();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      if (err instanceof ApiClientError && err.status === 422) {
        setPanError(err.message);
        await loadStatus();
      } else {
        setPanError(err instanceof Error ? err.message : 'PAN verification failed. Please retry.');
      }
    } finally {
      panForm.setValue('pan', '');
      setPanBusy(false);
    }
  }

  async function handleVerifyUpi(values: UpiFormValues) {
    if (upiBusy) return;
    setUpiError(null);
    setUpiResult(null);
    setUpiBusy(true);
    try {
      const res = await withAuthRetry(() =>
        http.request<UpiPennyDropResult>('/api/v1/kyc/upi/penny-drop', {
          method: 'POST',
          body: JSON.stringify({ upiVpa: values.upiVpa.trim() }),
        }),
      );
      setUpiResult(res);
      await loadStatus();
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        await handleSessionExpired();
        return;
      }
      setUpiError(err instanceof Error ? err.message : 'UPI verification failed. Please retry.');
    } finally {
      upiForm.setValue('upiVpa', '');
      setUpiBusy(false);
    }
  }

  const digilockerUrl = process.env.EXPO_PUBLIC_DIGILOCKER_URL?.trim() ?? '';

  async function handleOpenDigiLocker() {
    if (!digilockerUrl) return;
    try {
      await Linking.openURL(digilockerUrl);
    } catch {
      setError('Could not open DigiLocker. Check your connection and try again.');
    }
  }

  const status = kycStatus ? STATUS_COPY[kycStatus] : null;
  const aadhaarRefError = aadhaarForm.formState.errors.referenceId?.message;
  const aadhaarNameError = aadhaarForm.formState.errors.fullName?.message;
  const aadhaarDobError = aadhaarForm.formState.errors.dobYear?.message;
  const panValueError = panForm.formState.errors.pan?.message;
  const upiVpaError = upiForm.formState.errors.upiVpa?.message;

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
          <Text style={MOBILE_TYPOGRAPHY.title}>KYC Verification</Text>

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

          {status && kycStatus && (
            <View style={[mobileStyles.card, { gap: 8 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: 6,
                    backgroundColor: status.accent,
                  }}
                />
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{status.title}</Text>
              </View>
              <Text
                style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}
                accessibilityLabel={`KYC status: ${kycStatus}`}
              >
                Status: {kycStatus}
              </Text>
              <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>{status.body}</Text>
            </View>
          )}

          <Pressable
            onPress={() => void loadStatus()}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Refresh KYC status"
            accessibilityState={{ disabled: loading }}
            style={[
              mobileStyles.buttonBase,
              mobileStyles.secondaryButton,
              loading && { opacity: 0.55 },
            ]}
          >
            <Text style={mobileStyles.buttonTextDark}>
              {loading ? 'Refreshing...' : 'Refresh Status'}
            </Text>
          </Pressable>

          {kycStatus && kycStatus !== 'VERIFIED' && (
            <>
              <View style={[mobileStyles.card, { gap: 8 }]}>
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>How your details are used</Text>
                <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
                  Enter details exactly as printed on your documents. Rozora sends them to the
                  verification provider to confirm your identity. Nothing is saved on this device,
                  and no camera or photo-library permission is requested — there is no document
                  photo upload in this step. Only the verification result is kept on your Rozora
                  account.
                </Text>
              </View>

              <View style={[mobileStyles.card, { gap: 10 }]}>
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>DigiLocker</Text>
                <Text style={{ ...MOBILE_TYPOGRAPHY.body, lineHeight: 22 }}>
                  DigiLocker document fetch is not yet available in Rozora. When it is enabled, you
                  will be able to authorise DigiLocker to share your Aadhaar and PAN directly with
                  the verification provider.
                </Text>
                <Text style={MOBILE_TYPOGRAPHY.muted}>
                  Rozora never asks for your DigiLocker password and never treats opening DigiLocker
                  as a verification result — only the provider-confirmed outcome counts. For now,
                  verify with the Aadhaar OKYC and PAN steps below.
                </Text>
                {digilockerUrl ? (
                  <Pressable
                    onPress={handleOpenDigiLocker}
                    accessibilityRole="button"
                    accessibilityLabel="Open DigiLocker in your browser"
                    style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
                  >
                    <Text style={mobileStyles.buttonTextDark}>Open DigiLocker</Text>
                  </Pressable>
                ) : (
                  <Text
                    style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}
                    accessibilityLabel="DigiLocker integration not yet available"
                  >
                    Not yet available
                  </Text>
                )}
              </View>

              <View style={[mobileStyles.card, { gap: 12 }]}>
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Aadhaar OKYC verification</Text>
                <Text style={MOBILE_TYPOGRAPHY.muted}>
                  Enter the OKYC reference ID from your Aadhaar verification session (not your
                  12-digit Aadhaar number), your full name, and birth year.
                </Text>
                {aadhaarError && (
                  <Text
                    style={mobileStyles.errorText}
                    accessibilityLabel={`Aadhaar error: ${aadhaarError}`}
                    accessibilityLiveRegion="polite"
                  >
                    {aadhaarError}
                  </Text>
                )}
                {aadhaarSuccess && (
                  <Text
                    style={mobileStyles.successText}
                    accessibilityLabel={aadhaarSuccess}
                    accessibilityLiveRegion="polite"
                  >
                    {aadhaarSuccess}
                  </Text>
                )}
                <Controller
                  control={aadhaarForm.control}
                  name="referenceId"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder="OKYC reference ID"
                      placeholderTextColor={ROZORA_COLORS.textMuted}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      maxLength={128}
                      returnKeyType="next"
                      editable={!aadhaarBusy}
                      accessibilityLabel="Aadhaar OKYC reference ID"
                      style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                    />
                  )}
                />
                {aadhaarRefError && (
                  <Text style={mobileStyles.errorText} accessibilityLabel={aadhaarRefError}>
                    {aadhaarRefError}
                  </Text>
                )}
                <Controller
                  control={aadhaarForm.control}
                  name="fullName"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder="Full name as on Aadhaar"
                      placeholderTextColor={ROZORA_COLORS.textMuted}
                      autoComplete="name"
                      textContentType="name"
                      maxLength={120}
                      returnKeyType="next"
                      editable={!aadhaarBusy}
                      accessibilityLabel="Full name as on Aadhaar"
                      style={mobileStyles.input}
                    />
                  )}
                />
                {aadhaarNameError && (
                  <Text style={mobileStyles.errorText} accessibilityLabel={aadhaarNameError}>
                    {aadhaarNameError}
                  </Text>
                )}
                <Controller
                  control={aadhaarForm.control}
                  name="dobYear"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder="Birth year (e.g. 2002)"
                      placeholderTextColor={ROZORA_COLORS.textMuted}
                      keyboardType="number-pad"
                      maxLength={4}
                      returnKeyType="done"
                      editable={!aadhaarBusy}
                      accessibilityLabel="Birth year"
                      style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                      onSubmitEditing={aadhaarForm.handleSubmit(handleVerifyAadhaar)}
                    />
                  )}
                />
                {aadhaarDobError && (
                  <Text style={mobileStyles.errorText} accessibilityLabel={aadhaarDobError}>
                    {aadhaarDobError}
                  </Text>
                )}
                <Pressable
                  onPress={aadhaarForm.handleSubmit(handleVerifyAadhaar)}
                  disabled={aadhaarBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Verify Aadhaar OKYC"
                  accessibilityState={{ disabled: aadhaarBusy }}
                  style={[
                    mobileStyles.buttonBase,
                    mobileStyles.primaryButton,
                    aadhaarBusy && { opacity: 0.55 },
                  ]}
                >
                  <Text style={mobileStyles.buttonTextLight}>
                    {aadhaarBusy ? 'Verifying...' : 'Verify Aadhaar'}
                  </Text>
                </Pressable>
              </View>

              <View style={[mobileStyles.card, { gap: 12 }]}>
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>PAN verification</Text>
                <Text style={MOBILE_TYPOGRAPHY.muted}>
                  Enter your 10-character PAN exactly as issued (letters and digits, uppercase).
                </Text>
                {panError && (
                  <Text
                    style={mobileStyles.errorText}
                    accessibilityLabel={`PAN error: ${panError}`}
                    accessibilityLiveRegion="polite"
                  >
                    {panError}
                  </Text>
                )}
                {panSuccess && (
                  <Text
                    style={mobileStyles.successText}
                    accessibilityLabel={panSuccess}
                    accessibilityLiveRegion="polite"
                  >
                    {panSuccess}
                  </Text>
                )}
                <Controller
                  control={panForm.control}
                  name="pan"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={(text) => onChange(text.toUpperCase())}
                      onBlur={onBlur}
                      placeholder="PAN number (e.g. ABCDE1234F)"
                      placeholderTextColor={ROZORA_COLORS.textMuted}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      maxLength={10}
                      returnKeyType="done"
                      editable={!panBusy}
                      accessibilityLabel="PAN number"
                      style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                      onSubmitEditing={panForm.handleSubmit(handleVerifyPan)}
                    />
                  )}
                />
                {panValueError && (
                  <Text style={mobileStyles.errorText} accessibilityLabel={panValueError}>
                    {panValueError}
                  </Text>
                )}
                <Pressable
                  onPress={panForm.handleSubmit(handleVerifyPan)}
                  disabled={panBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Verify PAN"
                  accessibilityState={{ disabled: panBusy }}
                  style={[
                    mobileStyles.buttonBase,
                    mobileStyles.primaryButton,
                    panBusy && { opacity: 0.55 },
                  ]}
                >
                  <Text style={mobileStyles.buttonTextLight}>
                    {panBusy ? 'Verifying...' : 'Verify PAN'}
                  </Text>
                </Pressable>
              </View>

              <View style={[mobileStyles.card, { gap: 12 }]}>
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>UPI account verification</Text>
                <Text style={MOBILE_TYPOGRAPHY.muted}>
                  Enter your UPI VPA (e.g. yourname@okaxis). Rozora sends a penny-drop to confirm
                  the account belongs to you — the result below comes only from the provider.
                </Text>
                {upiError && (
                  <Text
                    style={mobileStyles.errorText}
                    accessibilityLabel={`UPI error: ${upiError}`}
                    accessibilityLiveRegion="polite"
                  >
                    {upiError}
                  </Text>
                )}
                {upiResult && (
                  <View style={{ gap: 6 }}>
                    <Text
                      style={[
                        upiResult.kycStatus === 'VERIFIED'
                          ? mobileStyles.successText
                          : mobileStyles.errorText,
                        MOBILE_TYPOGRAPHY.tabular,
                      ]}
                      accessibilityLabel={`UPI result: verified ${upiResult.verified}, name match score ${upiResult.nameMatchScore}, KYC status ${upiResult.kycStatus}`}
                      accessibilityLiveRegion="polite"
                    >
                      {upiResult.kycStatus === 'VERIFIED'
                        ? 'UPI verified — KYC complete. You can claim shifts and receive payouts.'
                        : 'UPI check complete — KYC is still in progress. Complete Aadhaar OKYC, PAN, and a matching UPI name (score 80+) to finish, or wait for manual review.'}
                    </Text>
                    <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                      Registered name: {upiResult.registeredName}
                    </Text>
                    <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                      Name match: {upiResult.nameMatchScore}%
                    </Text>
                    <Text style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}>
                      KYC status: {upiResult.kycStatus}
                    </Text>
                  </View>
                )}
                <Controller
                  control={upiForm.control}
                  name="upiVpa"
                  render={({ field: { onChange, onBlur, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      onBlur={onBlur}
                      placeholder="UPI ID (e.g. worker@okaxis)"
                      placeholderTextColor={ROZORA_COLORS.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                      maxLength={100}
                      returnKeyType="done"
                      editable={!upiBusy}
                      accessibilityLabel="UPI VPA"
                      style={mobileStyles.input}
                      onSubmitEditing={upiForm.handleSubmit(handleVerifyUpi)}
                    />
                  )}
                />
                {upiVpaError && (
                  <Text style={mobileStyles.errorText} accessibilityLabel={upiVpaError}>
                    {upiVpaError}
                  </Text>
                )}
                <Pressable
                  onPress={upiForm.handleSubmit(handleVerifyUpi)}
                  disabled={upiBusy}
                  accessibilityRole="button"
                  accessibilityLabel="Verify UPI account"
                  accessibilityState={{ disabled: upiBusy }}
                  style={[
                    mobileStyles.buttonBase,
                    mobileStyles.primaryButton,
                    upiBusy && { opacity: 0.55 },
                  ]}
                >
                  <Text style={mobileStyles.buttonTextLight}>
                    {upiBusy ? 'Verifying...' : 'Verify UPI'}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
