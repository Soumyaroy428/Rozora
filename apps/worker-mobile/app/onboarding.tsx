import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { setOnboardingCompleted } from '../src/lib/onboarding';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  mobileStyles,
  ROZORA_COLORS,
  ROZORA_RADII,
} from '../src/theme';

const STEPS = [
  {
    badge: 'STEP 1 OF 3',
    title: 'Find verified shifts near your hub',
    body: 'Browse nearby retail and dark-store shifts posted by verified Rozora employers. Complete Aadhaar, PAN, and UPI verification once to unlock instant shift claiming.',
    bullets: [
      'View hourly pay rate and open slots upfront',
      'Claim shifts matched to your location and KYC tier',
      'Review store address and shift instructions before arrival',
    ],
  },
  {
    badge: 'STEP 2 OF 3',
    title: 'Verify check-in and receive UPI payouts',
    body: 'Arrival attendance is confirmed using the store’s 30-second rotating QR code, foreground GPS geofence check, and check-in selfie. Shift wages are pre-funded in employer escrow.',
    bullets: [
      'Scan or enter the store’s live 6-digit QR code on arrival',
      'Confirm check-out when your shift finishes',
      'Track attendance status and UPI payout requests in one place',
    ],
  },
  {
    badge: 'STEP 3 OF 3',
    title: 'Permissions only when you need them',
    body: 'Rozora never asks for device permissions without explaining why first. You can grant these now or enable them later when discovering shifts or checking in.',
    bullets: [],
  },
] as const;

type PermissionState = 'not_requested' | 'granted' | 'denied';

export default function WorkerOnboardingScreen() {
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [locationStatus, setLocationStatus] = useState<PermissionState>('not_requested');
  const [notificationStatus, setNotificationStatus] = useState<PermissionState>('not_requested');
  const [saving, setSaving] = useState(false);
  const insets = useSafeAreaInsets();

  const currentStep = STEPS[stepIndex]!;
  const isLastStep = stepIndex === STEPS.length - 1;

  async function completeAndContinue() {
    if (saving) return;
    setSaving(true);
    await setOnboardingCompleted(true);
    setSaving(false);
    router.replace('/sign-in');
  }

  async function handleRequestLocation() {
    try {
      const result = await Location.requestForegroundPermissionsAsync();
      setLocationStatus(result.status === 'granted' ? 'granted' : 'denied');
    } catch {
      setLocationStatus('denied');
    }
  }

  async function handleRequestNotifications() {
    try {
      const result = await Notifications.requestPermissionsAsync();
      setNotificationStatus(result.status === 'granted' ? 'granted' : 'denied');
    } catch {
      setNotificationStatus('denied');
    }
  }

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
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 20,
          paddingTop: 12,
        }}
      >
        <View
          style={{
            backgroundColor: ROZORA_COLORS.primaryLight,
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: ROZORA_RADII.full,
          }}
        >
          <Text
            style={[
              MOBILE_TYPOGRAPHY.tabular,
              { fontSize: 12, fontWeight: '800', color: ROZORA_COLORS.primary },
            ]}
          >
            {currentStep.badge}
          </Text>
        </View>

        <Pressable
          onPress={completeAndContinue}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Skip onboarding"
          style={{
            minHeight: MOBILE_TOUCH_TARGET_DP,
            minWidth: MOBILE_TOUCH_TARGET_DP,
            justifyContent: 'center',
            alignItems: 'flex-end',
            paddingHorizontal: 8,
          }}
        >
          <Text style={{ fontSize: 15, fontWeight: '700', color: ROZORA_COLORS.textMuted }}>
            Skip
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={mobileStyles.scrollContent}>
        <Text style={[MOBILE_TYPOGRAPHY.heading, { marginTop: 8 }]}>{currentStep.title}</Text>
        <Text style={[MOBILE_TYPOGRAPHY.body, { color: ROZORA_COLORS.textMuted, lineHeight: 22 }]}>
          {currentStep.body}
        </Text>

        {currentStep.bullets.length > 0 && (
          <View style={[mobileStyles.card, { gap: 12, marginTop: 8 }]}>
            {currentStep.bullets.map((bullet) => (
              <View
                key={bullet}
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}
              >
                <View
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    marginTop: 7,
                    backgroundColor: ROZORA_COLORS.primary,
                  }}
                />
                <Text style={[MOBILE_TYPOGRAPHY.body, { flex: 1, lineHeight: 22 }]}>{bullet}</Text>
              </View>
            ))}
          </View>
        )}

        {isLastStep && (
          <View style={{ gap: 12, marginTop: 4 }}>
            <View style={[mobileStyles.card, { gap: 10 }]}>
              <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Foreground Location</Text>
              <Text style={MOBILE_TYPOGRAPHY.muted}>
                Used to find shifts near you and verify your store geofence during check-in. Never
                tracked continuously in the background.
              </Text>
              <Pressable
                onPress={handleRequestLocation}
                accessibilityRole="button"
                accessibilityLabel="Allow foreground location"
                style={[
                  mobileStyles.buttonBase,
                  locationStatus === 'granted'
                    ? mobileStyles.successButton
                    : mobileStyles.secondaryButton,
                ]}
              >
                <Text
                  style={
                    locationStatus === 'granted'
                      ? mobileStyles.buttonTextLight
                      : mobileStyles.buttonTextDark
                  }
                >
                  {locationStatus === 'granted'
                    ? 'Location Allowed'
                    : locationStatus === 'denied'
                      ? 'Location Denied (Retry)'
                      : 'Allow Location'}
                </Text>
              </Pressable>
            </View>

            <View style={[mobileStyles.card, { gap: 10 }]}>
              <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Shift &amp; Payout Alerts</Text>
              <Text style={MOBILE_TYPOGRAPHY.muted}>
                Used for booking confirmations, shift reminders, and UPI withdrawal updates.
              </Text>
              <Pressable
                onPress={handleRequestNotifications}
                accessibilityRole="button"
                accessibilityLabel="Allow notifications"
                style={[
                  mobileStyles.buttonBase,
                  notificationStatus === 'granted'
                    ? mobileStyles.successButton
                    : mobileStyles.secondaryButton,
                ]}
              >
                <Text
                  style={
                    notificationStatus === 'granted'
                      ? mobileStyles.buttonTextLight
                      : mobileStyles.buttonTextDark
                  }
                >
                  {notificationStatus === 'granted'
                    ? 'Notifications Allowed'
                    : notificationStatus === 'denied'
                      ? 'Notifications Denied (Retry)'
                      : 'Allow Notifications'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>

      <View
        style={{
          flexDirection: 'row',
          gap: 10,
          paddingHorizontal: 20,
          paddingVertical: 16,
          borderTopWidth: 1,
          borderTopColor: ROZORA_COLORS.border,
          backgroundColor: ROZORA_COLORS.surface,
        }}
      >
        {stepIndex > 0 && (
          <Pressable
            onPress={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            accessibilityRole="button"
            accessibilityLabel="Previous onboarding step"
            style={[mobileStyles.buttonBase, mobileStyles.secondaryButton, { flex: 1 }]}
          >
            <Text style={mobileStyles.buttonTextDark}>Back</Text>
          </Pressable>
        )}

        <Pressable
          onPress={() => {
            if (isLastStep) {
              void completeAndContinue();
            } else {
              setStepIndex((prev) => Math.min(STEPS.length - 1, prev + 1));
            }
          }}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel={isLastStep ? 'Continue to Rozora Student' : 'Next onboarding step'}
          style={[mobileStyles.buttonBase, mobileStyles.primaryButton, { flex: 2 }]}
        >
          <Text style={mobileStyles.buttonTextLight}>
            {isLastStep ? (saving ? 'Opening...' : 'Continue to Sign In') : 'Next'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
