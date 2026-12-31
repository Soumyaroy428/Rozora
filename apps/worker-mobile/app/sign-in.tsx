import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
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
import { emailSchema, indianPhoneSchema, otpCodeSchema } from '@rozora/validation';
import { saveSessionTokens } from '../src/lib/auth';
import { setOnboardingCompleted, setWelcomeSeen } from '../src/lib/onboarding';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  mobileStyles,
  ROZORA_COLORS,
} from '../src/theme';

import { API_BASE } from '../src/lib/env';
const http = new HttpClient(API_BASE);

const OTP_TTL_SECONDS = 300;
const RESEND_COOLDOWN_SECONDS = 30;

const phoneFormSchema = z.object({ phone: indianPhoneSchema });
const emailFormSchema = z.object({ email: emailSchema });
const otpFormSchema = z.object({ otp: otpCodeSchema });

type PhoneFormValues = z.infer<typeof phoneFormSchema>;
type EmailFormValues = z.infer<typeof emailFormSchema>;
type OtpFormValues = z.infer<typeof otpFormSchema>;

interface OtpSendResponse {
  otpSent: true;
  retryAfterSeconds: number;
}

interface OtpVerifyResponse {
  accessToken: string;
  refreshToken: string;
  user: { id: string; phone: string; email?: string | null; role: string; kycStatus: string };
}

function describeApiError(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) {
    return err.message;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return fallback;
}

function parseRetrySeconds(message: string, fallback: number): number {
  const match = /(\d+)\s*seconds/i.exec(message);
  if (!match) return fallback;
  const parsed = Number.parseInt(match[1] ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export default function WorkerSignInScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string | string[] }>();
  const modeParam = Array.isArray(params.mode) ? params.mode[0] : params.mode;
  const isRegister = modeParam === 'register';
  const [phase, setPhase] = useState<'phone' | 'otp'>('phone');
  const [channel, setChannel] = useState<'phone' | 'email'>('phone');
  const [sentPhone, setSentPhone] = useState('');
  const [sentEmail, setSentEmail] = useState('');
  const [serverError, setServerError] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [otpExpiresInSeconds, setOtpExpiresInSeconds] = useState(0);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const insets = useSafeAreaInsets();

  const phoneForm = useForm<PhoneFormValues>({
    resolver: zodResolver(phoneFormSchema),
    defaultValues: { phone: '+91' },
    mode: 'onBlur',
  });

  const emailForm = useForm<EmailFormValues>({
    resolver: zodResolver(emailFormSchema),
    defaultValues: { email: '' },
    mode: 'onBlur',
  });

  const otpForm = useForm<OtpFormValues>({
    resolver: zodResolver(otpFormSchema),
    defaultValues: { otp: '' },
    mode: 'onBlur',
  });

  const hasActiveTimer = cooldownSeconds > 0 || otpExpiresInSeconds > 0;

  useEffect(() => {
    if (!hasActiveTimer) return;
    const id = setInterval(() => {
      setCooldownSeconds((prev) => Math.max(0, prev - 1));
      setOtpExpiresInSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [hasActiveTimer]);

  async function handleSendOtp(values: PhoneFormValues | EmailFormValues) {
    if (sending) return;
    if (isRegister && !acceptedTerms) {
      setServerError('Please accept the Terms of Service and Privacy Notice to create an account.');
      return;
    }
    setServerError(null);
    setSending(true);
    try {
      const destination =
        channel === 'phone'
          ? { phone: (values as PhoneFormValues).phone }
          : { email: (values as EmailFormValues).email.trim().toLowerCase() };
      const res = await http.request<OtpSendResponse>('/api/v1/auth/otp/send', {
        method: 'POST',
        body: JSON.stringify({ ...destination, role: 'WORKER' }),
      });
      if (channel === 'phone') setSentPhone((values as PhoneFormValues).phone);
      else setSentEmail((values as EmailFormValues).email.trim().toLowerCase());
      setPhase('otp');
      otpForm.setValue('otp', '');
      setCooldownSeconds(res.retryAfterSeconds || RESEND_COOLDOWN_SECONDS);
      setOtpExpiresInSeconds(OTP_TTL_SECONDS);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 429) {
        setCooldownSeconds(parseRetrySeconds(err.message, RESEND_COOLDOWN_SECONDS));
      }
      setServerError(describeApiError(err, 'Failed to send OTP. Please try again.'));
    } finally {
      setSending(false);
    }
  }

  async function handleVerifyOtp(values: OtpFormValues) {
    if (verifying) return;
    setServerError(null);
    setVerifying(true);
    try {
      const destination = channel === 'phone' ? { phone: sentPhone } : { email: sentEmail };
      const res = await http.request<OtpVerifyResponse>('/api/v1/auth/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ ...destination, otp: values.otp }),
      });
      // D12 hardening: never enter the worker shell on a non-WORKER session.
      if (res.user?.role && res.user.role !== 'WORKER') {
        setServerError(
          'This account is not a worker account. Sign in with your worker mobile or linked email.',
        );
        otpForm.setValue('otp', '');
        setPhase('phone');
        return;
      }
      await saveSessionTokens({
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      });
      await setWelcomeSeen(true);
      await setOnboardingCompleted(true);
      http.setToken(res.accessToken);
      router.replace(isRegister ? '/(tabs)/kyc' : '/(tabs)');
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'OTP_MAX_ATTEMPTS_EXCEEDED') {
          setServerError(
            'Maximum OTP verification attempts exceeded. Request a new code to continue.',
          );
          setPhase('phone');
          phoneForm.setValue('phone', sentPhone);
          setOtpExpiresInSeconds(0);
          setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
        } else if (err.code === 'OTP_EXPIRED_OR_INVALID') {
          setServerError('This code has expired or was not requested. Request a new code.');
          setOtpExpiresInSeconds(0);
        } else if (err.code === 'OTP_INVALID') {
          setServerError('Invalid OTP code. Please check the code and try again.');
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError(describeApiError(err, 'Failed to verify OTP. Please try again.'));
      }
    } finally {
      setVerifying(false);
    }
  }

  async function handleResend() {
    if (sending || cooldownSeconds > 0) return;
    if (channel === 'phone') {
      if (!sentPhone) return;
      await handleSendOtp({ phone: sentPhone });
    } else {
      if (!sentEmail) return;
      await handleSendOtp({ email: sentEmail });
    }
  }

  function handleUseDifferentNumber() {
    setPhase('phone');
    setServerError(null);
    otpForm.setValue('otp', '');
    if (channel === 'phone') phoneForm.setValue('phone', sentPhone || '+91');
    else emailForm.setValue('email', sentEmail || '');
  }

  const phoneError = phoneForm.formState.errors.phone?.message;
  const emailError = emailForm.formState.errors.email?.message;
  const otpError = otpForm.formState.errors.otp?.message;
  const busy = sending || verifying;

  return (
    <View
      style={[
        mobileStyles.safeArea,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={mobileStyles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={MOBILE_TYPOGRAPHY.heading}>
            {phase === 'phone'
              ? isRegister
                ? 'Create your worker account'
                : channel === 'phone'
                  ? 'Sign in with your phone'
                  : 'Sign in with your email'
              : 'Enter the 6-digit code'}
          </Text>
          <Text style={[MOBILE_TYPOGRAPHY.muted, { lineHeight: 21 }]}>
            {phase === 'phone'
              ? channel === 'phone'
                ? isRegister
                  ? "Enter your mobile number to register. We'll send a one-time code — your worker account is created automatically after verification."
                  : "We'll send a one-time code to verify your number. New workers are registered automatically after verification."
                : isRegister
                  ? "Enter your email to register. We'll send a one-time code — your worker account is created automatically after verification."
                  : "We'll send a one-time code to your linked email. New workers are registered automatically after verification."
              : `Code sent to ${channel === 'phone' ? sentPhone : sentEmail}. It expires in 5 minutes.`}
          </Text>

          {serverError && (
            <Text
              style={mobileStyles.errorText}
              accessibilityLabel={`Error: ${serverError}`}
              accessibilityLiveRegion="polite"
            >
              {serverError}
            </Text>
          )}

          {busy && <ActivityIndicator color={ROZORA_COLORS.primary} />}

          {phase === 'phone' && (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => setChannel('phone')}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="Sign in with mobile OTP"
                  accessibilityState={{ disabled: busy, selected: channel === 'phone' }}
                  style={[
                    mobileStyles.buttonBase,
                    channel === 'phone' ? mobileStyles.primaryButton : mobileStyles.secondaryButton,
                    { flex: 1 },
                  ]}
                >
                  <Text
                    style={
                      channel === 'phone'
                        ? mobileStyles.buttonTextLight
                        : mobileStyles.buttonTextDark
                    }
                  >
                    Mobile OTP
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setChannel('email')}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel="Sign in with email OTP"
                  accessibilityState={{ disabled: busy, selected: channel === 'email' }}
                  style={[
                    mobileStyles.buttonBase,
                    channel === 'email' ? mobileStyles.primaryButton : mobileStyles.secondaryButton,
                    { flex: 1 },
                  ]}
                >
                  <Text
                    style={
                      channel === 'email'
                        ? mobileStyles.buttonTextLight
                        : mobileStyles.buttonTextDark
                    }
                  >
                    Email OTP
                  </Text>
                </Pressable>
              </View>
              {channel === 'phone' ? (
                <>
                  <Controller
                    control={phoneForm.control}
                    name="phone"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="+91XXXXXXXXXX"
                        placeholderTextColor={ROZORA_COLORS.textMuted}
                        keyboardType="phone-pad"
                        autoComplete="tel"
                        textContentType="telephoneNumber"
                        maxLength={13}
                        returnKeyType="done"
                        editable={!busy}
                        accessibilityLabel="Mobile number with country code"
                        accessibilityHint="Enter your 10-digit Indian mobile number starting with 6 to 9, prefixed with +91"
                        style={mobileStyles.input}
                        onSubmitEditing={phoneForm.handleSubmit(handleSendOtp)}
                      />
                    )}
                  />
                  {phoneError && (
                    <Text
                      style={mobileStyles.errorText}
                      accessibilityLabel={phoneError}
                      accessibilityLiveRegion="polite"
                    >
                      {phoneError}
                    </Text>
                  )}
                </>
              ) : (
                <>
                  <Controller
                    control={emailForm.control}
                    name="email"
                    render={({ field: { onChange, onBlur, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        onBlur={onBlur}
                        placeholder="you@example.com"
                        placeholderTextColor={ROZORA_COLORS.textMuted}
                        keyboardType="email-address"
                        autoComplete="email"
                        textContentType="emailAddress"
                        autoCapitalize="none"
                        returnKeyType="done"
                        editable={!busy}
                        accessibilityLabel="Email address"
                        accessibilityHint="Enter the email linked to your worker account, or any email to register"
                        style={mobileStyles.input}
                        onSubmitEditing={emailForm.handleSubmit(handleSendOtp)}
                      />
                    )}
                  />
                  {emailError && (
                    <Text
                      style={mobileStyles.errorText}
                      accessibilityLabel={emailError}
                      accessibilityLiveRegion="polite"
                    >
                      {emailError}
                    </Text>
                  )}
                </>
              )}
              {isRegister && (
                <Pressable
                  onPress={() => {
                    setAcceptedTerms((prev) => !prev);
                    setServerError(null);
                  }}
                  disabled={busy}
                  accessibilityRole="checkbox"
                  accessibilityLabel="I accept the Terms of Service and Privacy Notice"
                  accessibilityState={{ checked: acceptedTerms, disabled: busy }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 10,
                    minHeight: MOBILE_TOUCH_TARGET_DP,
                    paddingVertical: 6,
                  }}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 6,
                      borderWidth: 1.5,
                      borderColor: acceptedTerms ? ROZORA_COLORS.primary : ROZORA_COLORS.border,
                      backgroundColor: acceptedTerms
                        ? ROZORA_COLORS.primary
                        : ROZORA_COLORS.surface,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {acceptedTerms && (
                      <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>✓</Text>
                    )}
                  </View>
                  <Text style={[MOBILE_TYPOGRAPHY.muted, { flex: 1, lineHeight: 19 }]}>
                    I accept Rozora&apos;s Terms of Service and Privacy Notice, and understand I
                    control which documents I share during verification.
                  </Text>
                </Pressable>
              )}
              <Pressable
                onPress={
                  channel === 'phone'
                    ? phoneForm.handleSubmit(handleSendOtp)
                    : emailForm.handleSubmit(handleSendOtp)
                }
                disabled={busy || cooldownSeconds > 0}
                accessibilityRole="button"
                accessibilityLabel="Send OTP"
                accessibilityState={{ disabled: busy || cooldownSeconds > 0 }}
                style={[
                  mobileStyles.buttonBase,
                  mobileStyles.primaryButton,
                  (busy || cooldownSeconds > 0) && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextLight}>
                  {sending
                    ? 'Sending...'
                    : cooldownSeconds > 0
                      ? `Wait ${cooldownSeconds}s to resend`
                      : 'Send OTP'}
                </Text>
              </Pressable>
              <Text style={MOBILE_TYPOGRAPHY.muted}>
                Codes expire after 5 minutes. You can request up to 3 codes per 10 minutes.
              </Text>
              <Pressable
                onPress={() =>
                  router.replace({
                    pathname: '/sign-in',
                    params: { mode: isRegister ? 'login' : 'register' },
                  })
                }
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={
                  isRegister
                    ? 'Already have an account? Switch to login'
                    : 'New to Rozora? Switch to registration'
                }
                accessibilityState={{ disabled: busy }}
                style={[
                  mobileStyles.buttonBase,
                  { minHeight: MOBILE_TOUCH_TARGET_DP },
                  busy && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextDark}>
                  {isRegister ? 'Already have an account? Login' : 'New to Rozora? Create account'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => router.replace('/')}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Back to Rozora Student landing page"
                accessibilityState={{ disabled: busy }}
                style={[mobileStyles.buttonBase, { minHeight: MOBILE_TOUCH_TARGET_DP }]}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: ROZORA_COLORS.primary }}>
                  ‹ Back to Rozora Student overview
                </Text>
              </Pressable>
            </View>
          )}

          {phase === 'otp' && (
            <View style={{ gap: 12 }}>
              <Controller
                control={otpForm.control}
                name="otp"
                render={({ field: { onChange, onBlur, value } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="6-digit OTP"
                    placeholderTextColor={ROZORA_COLORS.textMuted}
                    keyboardType="number-pad"
                    autoComplete="sms-otp"
                    textContentType="oneTimeCode"
                    maxLength={6}
                    returnKeyType="done"
                    editable={!busy}
                    accessibilityLabel="6-digit OTP code"
                    accessibilityHint="Enter the 6-digit code sent to your phone"
                    style={[mobileStyles.input, MOBILE_TYPOGRAPHY.tabular]}
                    onSubmitEditing={otpForm.handleSubmit(handleVerifyOtp)}
                  />
                )}
              />
              {otpError && (
                <Text
                  style={mobileStyles.errorText}
                  accessibilityLabel={otpError}
                  accessibilityLiveRegion="polite"
                >
                  {otpError}
                </Text>
              )}
              <Text
                style={[MOBILE_TYPOGRAPHY.muted, MOBILE_TYPOGRAPHY.tabular]}
                accessibilityLabel={
                  otpExpiresInSeconds > 0
                    ? `Code expires in ${formatCountdown(otpExpiresInSeconds)}`
                    : 'Code expired. Request a new code.'
                }
              >
                {otpExpiresInSeconds > 0
                  ? `Code expires in ${formatCountdown(otpExpiresInSeconds)}`
                  : 'Code expired — request a new code.'}
              </Text>
              <Pressable
                onPress={otpForm.handleSubmit(handleVerifyOtp)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Verify OTP and continue"
                accessibilityState={{ disabled: busy }}
                style={[
                  mobileStyles.buttonBase,
                  mobileStyles.primaryButton,
                  busy && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextLight}>
                  {verifying ? 'Verifying...' : 'Verify & Continue'}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleResend}
                disabled={busy || cooldownSeconds > 0}
                accessibilityRole="button"
                accessibilityLabel="Resend OTP code"
                accessibilityState={{ disabled: busy || cooldownSeconds > 0 }}
                style={[
                  mobileStyles.buttonBase,
                  mobileStyles.secondaryButton,
                  (busy || cooldownSeconds > 0) && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextDark}>
                  {sending
                    ? 'Sending...'
                    : cooldownSeconds > 0
                      ? `Resend code (${cooldownSeconds}s)`
                      : 'Resend code'}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleUseDifferentNumber}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={
                  channel === 'phone' ? 'Use a different phone number' : 'Use a different email'
                }
                accessibilityState={{ disabled: busy }}
                style={[
                  mobileStyles.buttonBase,
                  { minHeight: MOBILE_TOUCH_TARGET_DP },
                  busy && { opacity: 0.55 },
                ]}
              >
                <Text style={mobileStyles.buttonTextDark}>
                  {channel === 'phone' ? 'Use a different number' : 'Use a different email'}
                </Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
