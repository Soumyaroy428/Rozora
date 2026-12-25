import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  ROZORA_COLORS,
  ROZORA_RADII,
  mobileStyles,
} from '../theme';

export const VERIFICATION_CONSENT_VERSION = 'mvp-v1.0';

interface ManualVerificationIntroProps {
  consentGiven: boolean;
  onToggleConsent: () => void;
  onContinue: () => void;
  onNeedHelp: () => void;
}

export function ManualVerificationIntro({
  consentGiven,
  onToggleConsent,
  onContinue,
  onNeedHelp,
}: ManualVerificationIntroProps) {
  return (
    <View style={[mobileStyles.card, styles.container]}>
      <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Identity Verification (MVP)</Text>
      <Text style={styles.body}>
        Rozora verifies worker identity to keep workplaces safe and ensure eligible workers receive
        shifts and payouts reliably.
      </Text>

      <View style={styles.methodBox}>
        <View style={styles.methodRow}>
          <Text style={styles.methodName}>Manual document verification</Text>
          <View style={[styles.badge, styles.badgeActive]}>
            <Text style={styles.badgeActiveText}>ACTIVE</Text>
          </View>
        </View>
        <View style={styles.methodRow}>
          <Text style={styles.methodNameMuted}>Aadhaar OTP authentication</Text>
          <View style={[styles.badge, styles.badgeDisabled]}>
            <Text style={styles.badgeDisabledText}>FUTURE</Text>
          </View>
        </View>
        <View style={styles.methodRow}>
          <Text style={styles.methodNameMuted}>DigiLocker verification</Text>
          <View style={[styles.badge, styles.badgeDisabled]}>
            <Text style={styles.badgeDisabledText}>FUTURE</Text>
          </View>
        </View>
      </View>

      <View style={styles.infoBlock}>
        <Text style={styles.infoTitle}>What documents may be requested</Text>
        <Text style={styles.infoText}>
          Voter ID, Driving Licence, Passport, Aadhaar (only where legally permitted), or other
          approved identity evidence. You are not required to submit Aadhaar as the only option.
        </Text>
      </View>

      <View style={styles.infoBlock}>
        <Text style={styles.infoTitle}>How your information is used</Text>
        <Text style={styles.infoText}>
          Submitted documents are used solely to verify your identity and age eligibility. Uploading
          a document does not automatically mark you verified — an administrator reviews it.
        </Text>
      </View>

      <View style={styles.infoBlock}>
        <Text style={styles.infoTitle}>Who can access it</Text>
        <Text style={styles.infoText}>
          Only authorized Rozora verification administrators can view submitted documents through
          protected private access. Documents are never made public.
        </Text>
      </View>

      <Pressable
        onPress={onToggleConsent}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: consentGiven }}
        accessibilityLabel="I have read the privacy notice and consent to manual identity verification"
        style={styles.consentRow}
      >
        <View style={[styles.checkbox, consentGiven && styles.checkboxChecked]}>
          {consentGiven && <Text style={styles.checkmark}>✓</Text>}
        </View>
        <Text style={styles.consentText}>
          I have read the privacy notice and consent to Rozora collecting and reviewing my selected
          identity document solely for identity verification ({VERIFICATION_CONSENT_VERSION}).
        </Text>
      </Pressable>

      <Pressable
        onPress={onContinue}
        disabled={!consentGiven}
        accessibilityRole="button"
        accessibilityLabel="Continue to manual document verification"
        accessibilityState={{ disabled: !consentGiven }}
        style={[
          mobileStyles.buttonBase,
          mobileStyles.primaryButton,
          !consentGiven && { opacity: 0.5 },
        ]}
      >
        <Text style={mobileStyles.buttonTextLight}>Continue to Manual Verification</Text>
      </Pressable>

      <Pressable
        onPress={onNeedHelp}
        accessibilityRole="button"
        accessibilityLabel="Need help with verification"
        style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
      >
        <Text style={mobileStyles.buttonTextDark}>Need Help / Onboarding Guide</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  body: {
    ...MOBILE_TYPOGRAPHY.body,
    fontSize: 14,
    lineHeight: 20,
  },
  methodBox: {
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    borderRadius: ROZORA_RADII.md,
    backgroundColor: ROZORA_COLORS.background,
    padding: 12,
    gap: 8,
  },
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  methodName: {
    fontSize: 14,
    fontWeight: '700',
    color: ROZORA_COLORS.text,
    flex: 1,
  },
  methodNameMuted: {
    fontSize: 14,
    color: ROZORA_COLORS.textMuted,
    flex: 1,
  },
  badge: {
    borderRadius: ROZORA_RADII.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeActive: {
    backgroundColor: '#E6F4F1',
  },
  badgeActiveText: {
    color: ROZORA_COLORS.success,
    fontSize: 11,
    fontWeight: '800',
  },
  badgeDisabled: {
    backgroundColor: '#E2E8F0',
  },
  badgeDisabledText: {
    color: ROZORA_COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  infoBlock: {
    gap: 2,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: ROZORA_COLORS.text,
  },
  infoText: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    minHeight: MOBILE_TOUCH_TARGET_DP,
    paddingVertical: 4,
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
  consentText: {
    ...MOBILE_TYPOGRAPHY.body,
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
});
