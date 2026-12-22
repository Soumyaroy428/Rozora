import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  ROZORA_COLORS,
  ROZORA_RADII,
  mobileStyles,
} from '../theme';

export type DigiLockerCategory = 'IDENTITY' | 'ADDRESS' | 'EDUCATION' | 'STUDENT';

interface CategorySpec {
  id: DigiLockerCategory;
  title: string;
  purpose: string;
  requirement: string;
  infoHint: string;
}

const CATEGORIES: readonly CategorySpec[] = [
  {
    id: 'IDENTITY',
    title: 'Identity Document',
    purpose: 'Verify identity and age.',
    requirement: 'Required for applicable identity verification.',
    infoHint: 'May retrieve name, year of birth, gender, and issuer reference.',
  },
  {
    id: 'ADDRESS',
    title: 'Address Document',
    purpose: 'Confirm address when required.',
    requirement: 'Optional unless needed for the applicable verification.',
    infoHint: 'May retrieve address line, city, state, and pincode.',
  },
  {
    id: 'EDUCATION',
    title: 'Education Certificate',
    purpose: 'Verify education and qualifications.',
    requirement: "Optional depending on the worker's profile and gig eligibility.",
    infoHint: 'May retrieve qualification name and issuing authority.',
  },
  {
    id: 'STUDENT',
    title: 'Student Document',
    purpose: 'Confirm student status.',
    requirement: 'Optional for general workers; relevant for students.',
    infoHint: 'May retrieve institution name and enrolment status.',
  },
] as const;

interface DigiLockerRequestExplanationProps {
  selectedCategories: DigiLockerCategory[];
  digilockerAvailable: boolean;
  digilockerMode: 'meripehchaan' | 'sandbox' | 'unconfigured';
  busy: boolean;
  onToggleCategory: (category: DigiLockerCategory) => void;
  onContinue: () => void;
  onCancel: () => void;
}

export function DigiLockerRequestExplanation({
  selectedCategories,
  digilockerAvailable,
  digilockerMode,
  busy,
  onToggleCategory,
  onContinue,
  onCancel,
}: DigiLockerRequestExplanationProps) {
  const canContinue = digilockerAvailable && !busy && selectedCategories.length > 0;

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <Text style={styles.title}>Connect your DigiLocker</Text>
        <Text style={styles.subtitle}>Secure document sharing.</Text>
        <Text style={styles.heading}>Choose what you want to share</Text>
        <Text style={styles.description}>
          Rozora needs certain documents to establish your identity and understand your
          qualifications.
        </Text>
      </View>

      <View style={styles.categoryList}>
        {CATEGORIES.map((item) => {
          const checked = selectedCategories.includes(item.id);
          return (
            <Pressable
              key={item.id}
              onPress={() => onToggleCategory(item.id)}
              disabled={busy}
              accessibilityRole="checkbox"
              accessibilityLabel={`${item.title}. ${item.purpose} ${item.requirement}`}
              accessibilityState={{ checked, disabled: busy }}
              style={[styles.categoryCard, checked && styles.categoryCardChecked]}
            >
              <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                {checked && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <View style={styles.categoryContent}>
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{item.title}</Text>
                <Text style={styles.categoryPurpose}>{item.purpose}</Text>
                <Text style={styles.categoryMeta}>{item.requirement}</Text>
                <Text style={styles.categoryHint}>{item.infoHint}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.availabilityNote}>
        Available documents depend on the issuing authority and your DigiLocker account.
      </Text>

      <View style={styles.controlPanel}>
        <Text style={styles.controlTitle}>Your control over your information</Text>
        <Text style={styles.controlBullet}>• You choose which available documents to share.</Text>
        <Text style={styles.controlBullet}>• Rozora explains the purpose of each request.</Text>
        <Text style={styles.controlBullet}>• You can cancel before granting consent.</Text>
        <Text style={styles.controlBullet}>
          • You can review imported information before submitting your profile.
        </Text>
      </View>

      <Text style={styles.disclaimer}>
        This is a Rozora preparation screen. Official DigiLocker sign-in and consent happen next on
        the official DigiLocker interface
        {digilockerMode === 'sandbox' ? ' (development sandbox mode active).' : '.'}
      </Text>

      {!digilockerAvailable && (
        <Text style={MOBILE_TYPOGRAPHY.muted}>
          Live DigiLocker credentials are not configured on the server yet. Cancel to enter your
          details manually instead.
        </Text>
      )}

      <View style={styles.actions}>
        <Pressable
          onPress={onContinue}
          disabled={!canContinue}
          accessibilityRole="button"
          accessibilityLabel="Continue to DigiLocker"
          accessibilityState={{ disabled: !canContinue }}
          style={[
            mobileStyles.buttonBase,
            mobileStyles.primaryButton,
            !canContinue && { opacity: 0.5 },
          ]}
        >
          <Text style={mobileStyles.buttonTextLight}>
            {busy ? 'Connecting securely to DigiLocker...' : 'Continue to DigiLocker'}
          </Text>
        </Pressable>
        <Pressable
          onPress={onCancel}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Cancel DigiLocker connection and use manual entry"
          accessibilityState={{ disabled: busy }}
          style={[mobileStyles.buttonBase, mobileStyles.secondaryButton, busy && { opacity: 0.5 }]}
        >
          <Text style={mobileStyles.buttonTextDark}>Cancel</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  headerBlock: {
    gap: 4,
  },
  title: {
    ...MOBILE_TYPOGRAPHY.title,
    fontSize: 20,
    color: ROZORA_COLORS.primaryDark,
  },
  subtitle: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontWeight: '600',
  },
  heading: {
    ...MOBILE_TYPOGRAPHY.cardTitle,
    marginTop: 6,
    fontSize: 17,
  },
  description: {
    ...MOBILE_TYPOGRAPHY.body,
    fontSize: 14,
    lineHeight: 20,
  },
  categoryList: {
    gap: 8,
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    minHeight: MOBILE_TOUCH_TARGET_DP,
    padding: 12,
    borderRadius: ROZORA_RADII.md,
    borderWidth: 1.5,
    borderColor: ROZORA_COLORS.border,
    backgroundColor: ROZORA_COLORS.surface,
  },
  categoryCardChecked: {
    borderColor: ROZORA_COLORS.primary,
    backgroundColor: ROZORA_COLORS.primaryLight,
  },
  checkbox: {
    width: 22,
    height: 22,
    marginTop: 2,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: ROZORA_COLORS.border,
    backgroundColor: ROZORA_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    borderColor: ROZORA_COLORS.primary,
    backgroundColor: ROZORA_COLORS.primary,
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  categoryContent: {
    flex: 1,
    gap: 2,
  },
  categoryPurpose: {
    ...MOBILE_TYPOGRAPHY.body,
    fontSize: 14,
  },
  categoryMeta: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  categoryHint: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 12,
  },
  availabilityNote: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  controlPanel: {
    backgroundColor: ROZORA_COLORS.background,
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    borderRadius: ROZORA_RADII.md,
    padding: 12,
    gap: 4,
  },
  controlTitle: {
    ...MOBILE_TYPOGRAPHY.cardTitle,
    fontSize: 14,
    marginBottom: 2,
  },
  controlBullet: {
    ...MOBILE_TYPOGRAPHY.body,
    fontSize: 13,
    lineHeight: 19,
  },
  disclaimer: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 12,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  actions: {
    gap: 8,
  },
});
