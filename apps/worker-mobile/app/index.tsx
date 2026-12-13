import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HttpClient } from '@rozora/api-client';
import rozoraLogo from '../assets/rozora-logo.png';
import { getStoredSessionTokens, restoreSession } from '../src/lib/auth';
import { setOnboardingCompleted, setWelcomeSeen } from '../src/lib/onboarding';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  mobileStyles,
  ROZORA_COLORS,
  ROZORA_RADII,
} from '../src/theme';

const API_BASE = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';
const http = new HttpClient(API_BASE);

const HIGHLIGHTS = [
  {
    title: 'Nearby shifts with upfront pay',
    detail: 'See distance, store role, hourly wage, and total shift payout before you claim.',
  },
  {
    title: 'Fast QR & GPS arrival check-in',
    detail:
      'Scan the store’s 30-second QR code and confirm your arrival within the store geofence.',
  },
  {
    title: 'Escrow-protected shift earnings',
    detail: 'Shift wages are pre-funded in employer escrow before shifts go live.',
  },
] as const;

export default function WorkerLandingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [checkingSession, setCheckingSession] = useState(true);
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const stored = await getStoredSessionTokens();
      if (!active) return;
      if (!stored) {
        setCheckingSession(false);
        return;
      }
      const restored = await restoreSession(http);
      if (!active) return;
      if (restored.user || restored.networkError) {
        await setWelcomeSeen(true);
        await setOnboardingCompleted(true);
        router.replace('/(tabs)');
        return;
      }
      setCheckingSession(false);
    })();
    return () => {
      active = false;
    };
  }, [router]);

  async function goToAuth(mode: 'login' | 'register') {
    if (navigating) return;
    setNavigating(true);
    try {
      await setWelcomeSeen(true);
      await setOnboardingCompleted(true);
      if (mode === 'register') {
        router.push({ pathname: '/sign-in', params: { mode: 'register' } });
      } else {
        router.push('/sign-in');
      }
    } finally {
      setNavigating(false);
    }
  }

  if (checkingSession) {
    return (
      <View
        style={[
          mobileStyles.safeArea,
          {
            justifyContent: 'center',
            alignItems: 'center',
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
      >
        <ActivityIndicator color={ROZORA_COLORS.primary} />
      </View>
    );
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
      <ScrollView
        contentContainerStyle={[
          mobileStyles.scrollContent,
          { justifyContent: 'space-between', gap: 20, paddingVertical: 24 },
        ]}
      >
        <View style={{ gap: 20 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Image
                source={rozoraLogo}
                accessibilityLabel="Rozora logo"
                style={{ width: 34, height: 34, borderRadius: 8 }}
                resizeMode="contain"
              />
              <Text style={{ fontSize: 18, fontWeight: '800', color: ROZORA_COLORS.text }}>
                Rozora Worker
              </Text>
            </View>
            <View
              style={{
                backgroundColor: ROZORA_COLORS.primaryLight,
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: ROZORA_RADII.full,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: ROZORA_COLORS.primaryDark,
                }}
              >
                Verified Shifts
              </Text>
            </View>
          </View>

          <View style={{ gap: 10 }}>
            <Text
              style={{
                fontSize: 30,
                lineHeight: 36,
                fontWeight: '800',
                color: ROZORA_COLORS.text,
              }}
            >
              Find shift work that fits your time.
            </Text>
            <Text style={[MOBILE_TYPOGRAPHY.muted, { fontSize: 15, lineHeight: 22 }]}>
              Browse nearby retail and dark-store shifts with transparent pay, fast arrival
              check-in, and protected earnings.
            </Text>
          </View>

          <View style={{ gap: 10 }}>
            <Pressable
              onPress={() => void goToAuth('login')}
              disabled={navigating}
              accessibilityRole="button"
              accessibilityLabel="Get started and sign in"
              accessibilityState={{ disabled: navigating }}
              style={[
                mobileStyles.buttonBase,
                mobileStyles.primaryButton,
                navigating && { opacity: 0.6 },
              ]}
            >
              <Text style={mobileStyles.buttonTextLight}>Get Started — Sign In</Text>
            </Pressable>

            <Pressable
              onPress={() => void goToAuth('register')}
              disabled={navigating}
              accessibilityRole="button"
              accessibilityLabel="Create a new worker account"
              accessibilityState={{ disabled: navigating }}
              style={[
                mobileStyles.buttonBase,
                mobileStyles.secondaryButton,
                navigating && { opacity: 0.6 },
              ]}
            >
              <Text style={mobileStyles.buttonTextDark}>New to Rozora? Create Account</Text>
            </Pressable>
          </View>

          <View
            style={{
              backgroundColor: ROZORA_COLORS.surface,
              borderRadius: ROZORA_RADII.lg,
              borderWidth: 1,
              borderColor: ROZORA_COLORS.border,
              paddingHorizontal: 16,
            }}
          >
            {HIGHLIGHTS.map((item, idx) => (
              <View
                key={item.title}
                style={{
                  paddingVertical: 14,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderTopColor: ROZORA_COLORS.border,
                  gap: 4,
                }}
              >
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{item.title}</Text>
                <Text style={[MOBILE_TYPOGRAPHY.muted, { lineHeight: 20 }]}>{item.detail}</Text>
              </View>
            ))}
          </View>
        </View>

        <Pressable
          onPress={() => router.push('/onboarding')}
          accessibilityRole="button"
          accessibilityLabel="Learn how Rozora onboarding and permissions work"
          style={[
            mobileStyles.buttonBase,
            { minHeight: MOBILE_TOUCH_TARGET_DP, alignSelf: 'center' },
          ]}
        >
          <Text style={{ fontSize: 14, fontWeight: '700', color: ROZORA_COLORS.primary }}>
            How onboarding &amp; permissions work ›
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
