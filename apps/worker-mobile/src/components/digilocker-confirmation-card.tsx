import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MOBILE_TYPOGRAPHY, ROZORA_COLORS, ROZORA_RADII, mobileStyles } from '../theme';

interface DigiLockerConfirmationCardProps {
  personalDetailsSaved: boolean;
  personalSummary?: string;
  educationSaved: boolean;
  educationSummary?: string;
  retrievedCount: number;
  missingCount: number;
  kycStatus: string;
  busy: boolean;
  message: string | null;
  error: string | null;
  onConfirmSubmit: () => void;
  onResubmit: () => void;
  onGoBackEdit: () => void;
}

export function DigiLockerConfirmationCard({
  personalDetailsSaved,
  personalSummary,
  educationSaved,
  educationSummary,
  retrievedCount,
  missingCount,
  kycStatus,
  busy,
  message,
  error,
  onConfirmSubmit,
  onResubmit,
  onGoBackEdit,
}: DigiLockerConfirmationCardProps) {
  const canSubmit = personalDetailsSaved && !busy && kycStatus !== 'VERIFIED';

  return (
    <View style={[mobileStyles.card, styles.container]}>
      <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Final confirmation</Text>
      <Text style={styles.question}>Are these details correct?</Text>

      <View style={styles.summaryBlock}>
        <Text style={styles.summaryLine}>
          Personal details: {personalDetailsSaved ? personalSummary || 'Saved' : 'Not saved yet'}
        </Text>
        <Text style={styles.summaryLine}>
          Education details: {educationSaved ? educationSummary || 'Saved' : 'Optional / not saved'}
        </Text>
        <Text style={styles.summaryLine}>
          Documents received: {retrievedCount}
          {missingCount > 0 ? ` · Missing optional/requested: ${missingCount}` : ''}
        </Text>
        <Text style={styles.summaryLine}>Current identity status: {kycStatus}</Text>
      </View>

      {error && (
        <Text style={mobileStyles.errorText} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      {message && (
        <Text style={mobileStyles.successText} accessibilityLiveRegion="polite">
          {message}
        </Text>
      )}

      {kycStatus === 'REJECTED' ? (
        <Pressable
          onPress={onResubmit}
          disabled={busy}
          accessibilityRole="button"
          accessibilityLabel="Resubmit profile for verification"
          accessibilityState={{ disabled: busy }}
          style={[mobileStyles.buttonBase, mobileStyles.primaryButton, busy && { opacity: 0.55 }]}
        >
          <Text style={mobileStyles.buttonTextLight}>
            {busy ? 'Resubmitting...' : 'Resubmit for Verification'}
          </Text>
        </Pressable>
      ) : (
        <Pressable
          onPress={onConfirmSubmit}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityLabel="Confirm and Submit profile for verification"
          accessibilityState={{ disabled: !canSubmit }}
          style={[
            mobileStyles.buttonBase,
            mobileStyles.primaryButton,
            !canSubmit && { opacity: 0.5 },
          ]}
        >
          <Text style={mobileStyles.buttonTextLight}>
            {busy ? 'Submitting...' : kycStatus === 'VERIFIED' ? 'Verified' : 'Confirm and Submit'}
          </Text>
        </Pressable>
      )}

      <Pressable
        onPress={onGoBackEdit}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Go back and edit details"
        accessibilityState={{ disabled: busy }}
        style={[mobileStyles.buttonBase, mobileStyles.secondaryButton, busy && { opacity: 0.5 }]}
      >
        <Text style={mobileStyles.buttonTextDark}>Go Back and Edit</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  question: {
    ...MOBILE_TYPOGRAPHY.body,
    fontWeight: '700',
  },
  summaryBlock: {
    backgroundColor: ROZORA_COLORS.background,
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    borderRadius: ROZORA_RADII.md,
    padding: 12,
    gap: 4,
  },
  summaryLine: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 13,
    lineHeight: 19,
    color: ROZORA_COLORS.text,
  },
});
