import { useRootNavigationState, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HttpClient } from '@rozora/api-client';
import rozoraLogo from '../assets/rozora-logo.png';
import { getStoredSessionTokens, restoreSession } from '../src/lib/auth';
import { setOnboardingCompleted, setWelcomeSeen } from '../src/lib/onboarding';
import { LandingCarousel, type LandingSlide } from '../src/components/landing-carousel';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  mobileStyles,
  ROZORA_RADII,
} from '../src/theme';

import heroWorker from '../assets/landing/hero-worker.jpg';
import opportunitiesWorker from '../assets/landing/opportunities-worker.jpg';
import aboutTeam from '../assets/landing/about-team.jpg';
import employerHiring from '../assets/landing/employer-hiring.jpg';
import categoryPacking from '../assets/landing/category-packing.jpg';
import categoryMarketing from '../assets/landing/category-marketing.jpg';
import categoryDesignTech from '../assets/landing/category-design-tech.jpg';
import categoryElderCare from '../assets/landing/category-elder-care.jpg';
import categoryHospital from '../assets/landing/category-hospital.jpg';
import categoryKids from '../assets/landing/category-kids.jpg';
import categoryPetCare from '../assets/landing/category-pet-care.jpg';
import categoryHomework from '../assets/landing/category-homework.jpg';
import categoryEvents from '../assets/landing/category-events.jpg';

import { API_BASE } from '../src/lib/env';
const http = new HttpClient(API_BASE);

/** Screenshot palette (worker landing design). */
const DESIGN = {
  bg: '#FFE4F3',
  surface: '#FFF5FA',
  lavender: '#F3C6EC',
  ink: '#1D1033',
  muted: '#5B4A73',
  indigo: '#28186C',
  orange: '#FF7A1A',
  orangeDark: '#E86A0D',
  border: '#EEC2E4',
} as const;

/** Carousel slides from `assets/landing/` (hero set first, then categories). */
const LANDING_SLIDES: readonly LandingSlide[] = [
  {
    source: heroWorker,
    caption: 'Shifts near your campus',
    accessibilityLabel: 'Student worker checking flexible local shifts on her phone',
  },
  {
    source: opportunitiesWorker,
    caption: 'Pick hours around your classes',
    accessibilityLabel: 'Young worker browsing nearby part-time shift options on a mobile phone',
  },
  {
    source: aboutTeam,
    caption: 'Teams hire verified workers fast',
    accessibilityLabel: 'Team coordinating shift schedules together',
  },
  {
    source: employerHiring,
    caption: 'Escrow-backed, on-time pay',
    accessibilityLabel: 'Store manager reviewing shift worker availability',
  },
  {
    source: categoryPacking,
    caption: 'Store & packing shifts',
    accessibilityLabel: 'Worker packing orders for dispatch',
  },
  {
    source: categoryMarketing,
    caption: 'Sales & marketing shifts',
    accessibilityLabel: 'Field worker promoting products',
  },
  {
    source: categoryDesignTech,
    caption: 'Design & tech projects',
    accessibilityLabel: 'Design and tech work on a laptop',
  },
  {
    source: categoryElderCare,
    caption: 'Elder care shifts',
    accessibilityLabel: 'Companion support for an elderly person',
  },
  {
    source: categoryHospital,
    caption: 'Hospital visits',
    accessibilityLabel: 'Hospital support visit',
  },
  {
    source: categoryKids,
    caption: 'Kids activities',
    accessibilityLabel: 'Kids learning activity session',
  },
  {
    source: categoryPetCare,
    caption: 'Pet care & errands',
    accessibilityLabel: 'Pet care and errands',
  },
  {
    source: categoryHomework,
    caption: 'Homework & home help',
    accessibilityLabel: 'Homework help at home',
  },
  {
    source: categoryEvents,
    caption: 'Events & festivals',
    accessibilityLabel: 'Event management setup',
  },
] as const;

const STAT_CHIPS = [
  { icon: '₹', title: '₹450 / Shift', sub: '4-Hour Flexible Slots' },
  { icon: '◎', title: '15 Mins Distance', sub: 'Around your college/campus' },
  { icon: '⚡', title: 'Instant UPI Payout', sub: 'Same-day bank transfer' },
] as const;

const BENEFIT_CARDS = [
  {
    title: 'Earn ₹450 in 4 hours',
    desc: 'Get paid instantly via UPI right after your verified shift.',
    glyph: '₹',
  },
  {
    title: 'Work while you study',
    desc: 'Flexible shifts designed around your college schedule.',
    glyph: '🎓',
  },
  {
    title: 'Turn spare time into cash',
    desc: 'Pick short 4-hour gigs within 15 mins of your campus.',
    glyph: '⏳',
  },
] as const;

const HOW_IT_WORKS = [
  {
    num: '01',
    title: 'Sign Up Once',
    desc: 'Fill out the 30-second waitlist form with your area.',
  },
  {
    num: '02',
    title: 'Get Shift Alerts',
    desc: 'Receive nearby 4-hour shift details on WhatsApp.',
  },
  {
    num: '03',
    title: 'Work & Get Paid',
    desc: 'Scan QR at the store & get ₹450 via instant UPI.',
  },
] as const;

type ShiftType = {
  label: string;
  image: typeof heroWorker;
  accessibilityLabel: string;
};

const SHIFT_TYPES: readonly ShiftType[] = [
  {
    label: 'Store, kitchen, and event staff',
    image: categoryPacking,
    accessibilityLabel: 'Worker packing orders for dispatch',
  },
  {
    label: 'Sales, surveys, and field work',
    image: categoryMarketing,
    accessibilityLabel: 'Field worker promoting products',
  },
  {
    label: 'Customer ops and data work',
    image: categoryDesignTech,
    accessibilityLabel: 'Customer operations and data work on a laptop',
  },
  {
    label: 'Design, content, and tech projects',
    image: categoryDesignTech,
    accessibilityLabel: 'Design and tech work on a laptop',
  },
  {
    label: 'Elder company and hospital visits',
    image: categoryElderCare,
    accessibilityLabel: 'Companion support for an elderly person',
  },
  {
    label: "Homework, revision, and kids' activities",
    image: categoryKids,
    accessibilityLabel: 'Kids learning activity session',
  },
  {
    label: 'Pet care, errands, and home setup',
    image: categoryPetCare,
    accessibilityLabel: 'Pet care and errands',
  },
  {
    label: 'Festivals, events, and trips',
    image: categoryEvents,
    accessibilityLabel: 'Event management setup',
  },
] as const;

export default function WorkerLandingScreen() {
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();
  const navReady = Boolean(rootNavigationState?.key);
  const insets = useSafeAreaInsets();
  const [checkingSession, setCheckingSession] = useState(true);
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    if (!navReady) return;
    let active = true;
    void (async () => {
      try {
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
      } catch {
        // Fall through to landing screen instead of crashing on startup.
      }
      if (active) setCheckingSession(false);
    })();
    return () => {
      active = false;
    };
  }, [navReady, router]);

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
          styles.loadingWrap,
          { paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: DESIGN.bg },
        ]}
      >
        <Image
          source={rozoraLogo}
          accessibilityLabel="Rozora logo"
          style={{ width: 54, height: 54, borderRadius: 12 }}
          resizeMode="contain"
        />
        <Text style={[MOBILE_TYPOGRAPHY.muted, { color: DESIGN.muted }]}>Opening Rozora…</Text>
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
          backgroundColor: DESIGN.bg,
        },
      ]}
    >
      <ScrollView
        contentContainerStyle={[
          mobileStyles.scrollContent,
          { backgroundColor: DESIGN.bg, paddingBottom: 28, paddingTop: 0 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header: logo + Get Started / Login (matches design) */}
        <View style={styles.headerRow}>
          <View style={styles.brandRow}>
            <Image
              source={rozoraLogo}
              accessibilityLabel="Rozora logo"
              style={{ width: 34, height: 34, borderRadius: 8 }}
              resizeMode="contain"
            />
            <Text style={styles.brandText}>Rozora</Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => void goToAuth('register')}
              disabled={navigating}
              accessibilityRole="button"
              accessibilityLabel="Get started — create your worker account"
              accessibilityState={{ disabled: navigating }}
              style={({ pressed }) => [
                styles.pillOrange,
                pressed && styles.pressed,
                navigating && styles.disabled,
              ]}
            >
              <Text style={styles.pillOrangeText}>Get Started</Text>
            </Pressable>
            <Pressable
              onPress={() => void goToAuth('login')}
              disabled={navigating}
              accessibilityRole="button"
              accessibilityLabel="Log in to your worker account"
              accessibilityState={{ disabled: navigating }}
              style={({ pressed }) => [
                styles.pillOutline,
                pressed && styles.pressed,
                navigating && styles.disabled,
              ]}
            >
              <Text style={styles.pillOutlineText}>Login</Text>
            </Pressable>
          </View>
        </View>

        {/* Image carousel: directly below header, full-bleed edge to edge */}
        <View style={styles.carouselBleed}>
          <LandingCarousel slides={LANDING_SLIDES} />
        </View>

        {/* Hero (design screen 1) */}
        <View style={styles.hero}>
          <View style={styles.liveBadge}>
            <Text style={styles.liveBadgeText}>⚡ Now Live in Kolkata</Text>
          </View>
          <Text style={styles.heroTitle} accessibilityRole="header">
            Short-Term 4-Hour Shifts Near Your College. You Work, We Pay, Instantly.
          </Text>
          <Text style={styles.heroSub}>
            Earn ₹450 per shift within 15 mins of your campus. 100% Free to apply • No hidden fees.
          </Text>
          <Pressable
            onPress={() => void goToAuth('register')}
            disabled={navigating}
            accessibilityRole="button"
            accessibilityLabel="Apply in 30 seconds — create your worker account"
            accessibilityState={{ disabled: navigating }}
            style={({ pressed }) => [
              styles.ctaOrange,
              pressed && styles.pressed,
              navigating && styles.disabled,
            ]}
          >
            <Text style={styles.ctaOrangeText}>Apply in 30 Seconds →</Text>
          </Pressable>
          <Text style={styles.noExperience}>★ No prior experience required</Text>
        </View>

        {/* Stat chips */}
        <View style={styles.chipsRow} accessibilityLabel="Shift highlights">
          {STAT_CHIPS.map((chip) => (
            <View key={chip.title} style={styles.chip}>
              <Text style={styles.chipIcon} accessibilityElementsHidden>
                {chip.icon}
              </Text>
              <Text style={styles.chipTitle}>{chip.title}</Text>
              <Text style={styles.chipSub}>{chip.sub}</Text>
            </View>
          ))}
        </View>

        {/* Benefits (screen 1 lower) */}
        <Text style={styles.sectionTitle} accessibilityRole="header">
          Start Earning, Working and Growing with Rozora
        </Text>
        <View style={styles.cardStack}>
          {BENEFIT_CARDS.map((card) => (
            <View key={card.title} style={styles.lavenderCard}>
              <Text style={styles.cardGlyph} accessibilityElementsHidden>
                {card.glyph}
              </Text>
              <View style={styles.flex}>
                <Text style={styles.cardTitle}>{card.title}</Text>
                <Text style={styles.cardDesc}>{card.desc}</Text>
              </View>
            </View>
          ))}
          <View style={styles.lavenderCard}>
            <Text style={styles.cardGlyph} accessibilityElementsHidden>
              🛡
            </Text>
            <View style={styles.flex}>
              <Text style={styles.cardTitle}>100% Safe &amp; Zero fees</Text>
              <Text style={styles.cardDesc}>
                KYC-verified stores with guaranteed payouts and zero fees.
              </Text>
            </View>
          </View>
        </View>

        {/* How it works (screen 2) */}
        <Text style={[styles.sectionTitle, styles.uppercase]} accessibilityRole="header">
          How It Works
        </Text>
        <View style={styles.cardStack}>
          {HOW_IT_WORKS.map((step) => (
            <View key={step.num} style={styles.stepCard}>
              <Text style={styles.stepNum}>{step.num}</Text>
              <View style={styles.flex}>
                <Text style={styles.cardTitle}>{step.title}</Text>
                <Text style={styles.cardDescMuted}>{step.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Type of shifts with photos (screen 2 list) */}
        <Text style={[styles.sectionTitle, styles.uppercase]} accessibilityRole="header">
          Type of Shifts
        </Text>
        <View style={styles.typesCard}>
          {SHIFT_TYPES.map((item) => (
            <View key={item.label} style={styles.typeItem}>
              <Image
                source={item.image}
                accessibilityLabel={item.accessibilityLabel}
                resizeMode="contain"
                style={styles.typeImage}
              />
              <View style={styles.typeLabelRow}>
                <Text style={styles.typeStar} accessibilityElementsHidden>
                  ✳
                </Text>
                <Text style={styles.typeLabel}>{item.label}</Text>
              </View>
            </View>
          ))}
        </View>
        <Text style={styles.typesNote}>
          Every shift is booked, verified and paid inside the Rozora Worker mobile app — download it
          to see live openings near you.
        </Text>

        {/* Employer strip */}
        <View style={styles.employerCard}>
          <Text style={styles.employerTitle}>Hiring? Post shifts in minutes</Text>
          <Text style={styles.employerDesc}>
            Escrow-funded wages, KYC-verified nearby workers, QR + GPS check-in.
          </Text>
          <Pressable
            onPress={() => router.push('/onboarding')}
            accessibilityRole="button"
            accessibilityLabel="Learn how Rozora onboarding and permissions work"
            style={({ pressed }) => [styles.employerLink, pressed && styles.pressed]}
          >
            <Text style={styles.employerLinkText}>How onboarding &amp; permissions work ›</Text>
          </Pressable>
        </View>

        {/* Final CTA (screen 2 dark card) */}
        <View style={styles.ctaCard}>
          <Text style={styles.ctaTitle}>Ready to earn ₹450 in 4 hours?</Text>
          <Pressable
            onPress={() => void goToAuth('register')}
            disabled={navigating}
            accessibilityRole="button"
            accessibilityLabel="Join early access — create your worker account"
            accessibilityState={{ disabled: navigating }}
            style={({ pressed }) => [
              styles.ctaOrangeWide,
              pressed && styles.pressed,
              navigating && styles.disabled,
            ]}
          >
            <Text style={styles.ctaOrangeText}>Join Early Access</Text>
          </Pressable>
          <Text style={styles.ctaNote}>★ 100% Free • No registration fees</Text>
          <Text style={styles.ctaSub}>Android &amp; iOS — sign in inside the app with OTP</Text>
        </View>
        <Text style={styles.footerLine}>rozora-worker.vercel.app • @rozora2026</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingWrap: { alignItems: 'center', justifyContent: 'center', gap: 14 },
  carouselBleed: {
    // Cancel the scrollContent side padding so the carousel spans edge to edge.
    marginHorizontal: -20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { fontSize: 19, fontWeight: '800', color: DESIGN.indigo },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pillOrange: {
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: ROZORA_RADII.full,
    backgroundColor: DESIGN.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOrangeText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  pillOutline: {
    minHeight: 40,
    paddingHorizontal: 18,
    borderRadius: ROZORA_RADII.full,
    borderWidth: 1.5,
    borderColor: DESIGN.indigo,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOutlineText: { color: DESIGN.indigo, fontSize: 14, fontWeight: '800' },
  hero: { alignItems: 'center', gap: 12, paddingTop: 6 },
  liveBadge: {
    backgroundColor: DESIGN.lavender,
    borderRadius: ROZORA_RADII.full,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  liveBadgeText: { fontSize: 12, fontWeight: '800', color: DESIGN.indigo },
  heroTitle: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
    color: DESIGN.ink,
    textAlign: 'center',
  },
  heroSub: { fontSize: 15, lineHeight: 22, color: DESIGN.ink, textAlign: 'center' },
  ctaOrange: {
    minHeight: 52,
    paddingHorizontal: 28,
    borderRadius: ROZORA_RADII.full,
    backgroundColor: DESIGN.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaOrangeWide: {
    alignSelf: 'stretch',
    minHeight: 52,
    borderRadius: ROZORA_RADII.full,
    backgroundColor: DESIGN.orange,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaOrangeText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  noExperience: { fontSize: 14, fontWeight: '700', color: DESIGN.indigo },
  chipsRow: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    backgroundColor: DESIGN.surface,
    borderWidth: 1,
    borderColor: DESIGN.border,
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  chipIcon: { fontSize: 16, fontWeight: '800', color: DESIGN.orange },
  chipTitle: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '800',
    color: DESIGN.ink,
    textAlign: 'center',
  },
  chipSub: { marginTop: 2, fontSize: 11, lineHeight: 14, color: DESIGN.muted, textAlign: 'center' },
  sectionTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    color: DESIGN.ink,
    textAlign: 'center',
    marginTop: 8,
  },
  uppercase: { textTransform: 'uppercase', letterSpacing: 0.4 },
  cardStack: { gap: 12 },
  flex: { flex: 1 },
  lavenderCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: DESIGN.lavender,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  cardGlyph: { fontSize: 24, color: DESIGN.indigo },
  cardTitle: { fontSize: 17, fontWeight: '800', color: DESIGN.ink },
  cardDesc: { marginTop: 3, fontSize: 14, lineHeight: 20, color: DESIGN.ink },
  cardDescMuted: { marginTop: 3, fontSize: 14, lineHeight: 20, color: DESIGN.muted },
  stepCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    backgroundColor: DESIGN.surface,
    borderWidth: 1,
    borderColor: DESIGN.border,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  stepNum: { fontSize: 22, fontWeight: '800', color: DESIGN.indigo },
  typesCard: {
    backgroundColor: DESIGN.surface,
    borderWidth: 1,
    borderColor: DESIGN.border,
    borderRadius: 24,
    padding: 16,
    gap: 14,
  },
  typeItem: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: DESIGN.border,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  typeImage: { width: '100%', height: 170, backgroundColor: DESIGN.bg },
  typeLabelRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  typeStar: { color: DESIGN.indigo, fontWeight: '800' },
  typeLabel: { flex: 1, fontSize: 15, fontWeight: '700', color: DESIGN.ink },
  typesNote: { fontSize: 13, lineHeight: 19, color: DESIGN.muted, textAlign: 'center' },
  employerCard: {
    backgroundColor: DESIGN.surface,
    borderWidth: 1,
    borderColor: DESIGN.border,
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  employerTitle: { fontSize: 18, fontWeight: '800', color: DESIGN.ink },
  employerDesc: { fontSize: 14, lineHeight: 20, color: DESIGN.muted },
  employerLink: { marginTop: 6, minHeight: MOBILE_TOUCH_TARGET_DP, justifyContent: 'center' },
  employerLinkText: { fontSize: 14, fontWeight: '700', color: DESIGN.indigo },
  ctaCard: {
    backgroundColor: DESIGN.indigo,
    borderRadius: 28,
    paddingHorizontal: 22,
    paddingVertical: 28,
    alignItems: 'center',
    gap: 12,
  },
  ctaTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  ctaNote: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.92)' },
  ctaSub: { fontSize: 12, color: 'rgba(255,255,255,0.75)' },
  footerLine: { textAlign: 'center', fontSize: 12, fontWeight: '700', color: DESIGN.muted },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.6 },
});
