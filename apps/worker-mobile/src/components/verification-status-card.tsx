import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MOBILE_TYPOGRAPHY, ROZORA_COLORS, ROZORA_RADII, mobileStyles } from '../theme';

export type WorkerVerificationStatus =
  'NOT_STARTED' | 'PENDING' | 'UNDER_REVIEW' | 'VERIFIED' | 'REJECTED' | 'RESUBMISSION_REQUIRED';

const STATUS_META: Record<
  WorkerVerificationStatus,
  { label: string; description: string; bg: string; fg: string }
> = {
  NOT_STARTED: {
    label: 'Not Started',
    description: 'Submit an approved identity document to begin manual verification.',
    bg: '#E2E8F0',
    fg: ROZORA_COLORS.textMuted,
  },
  PENDING: {
    label: 'Pending Review',
    description:
      'Your documents were submitted and are waiting for an authorized administrator to review them.',
    bg: '#FFF1E6',
    fg: '#D95B00',
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    description: 'An authorized Rozora administrator is currently reviewing your submission.',
    bg: '#EEF2FF',
    fg: ROZORA_COLORS.primary,
  },
  VERIFIED: {
    label: 'Verified',
    description: 'Your identity verification is approved.',
    bg: '#E6F4F1',
    fg: ROZORA_COLORS.success,
  },
  REJECTED: {
    label: 'Rejected',
    description: 'Your submission could not be approved. Review the reason below and resubmit.',
    bg: '#FEE2E2',
    fg: ROZORA_COLORS.danger,
  },
  RESUBMISSION_REQUIRED: {
    label: 'Resubmission Required',
    description: 'Please upload clearer or corrected documents and resubmit for review.',
    bg: '#FFF1E6',
    fg: '#D95B00',
  },
};

interface VerificationStatusCardProps {
  status: WorkerVerificationStatus;
  verificationReference?: string | null;
  rejectionReason?: string | null;
  onStartOrResubmit?: () => void;
}

export function VerificationStatusCard({
  status,
  verificationReference,
  rejectionReason,
  onStartOrResubmit,
}: VerificationStatusCardProps) {
  const meta = STATUS_META[status];
  const needsAction =
    status === 'NOT_STARTED' || status === 'REJECTED' || status === 'RESUBMISSION_REQUIRED';

  return (
    <View style={[mobileStyles.card, styles.container]}>
      <View style={styles.header}>
        <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Identity verification status</Text>
        <View style={[styles.pill, { backgroundColor: meta.bg }]}>
          <Text style={[styles.pillText, { color: meta.fg }]}>{meta.label}</Text>
        </View>
      </View>

      <Text style={styles.description}>{meta.description}</Text>

      {verificationReference ? (
        <View style={styles.metaBox}>
          <Text style={styles.metaLabel}>Verification Reference</Text>
          <Text style={[styles.metaValue, MOBILE_TYPOGRAPHY.tabular]}>{verificationReference}</Text>
        </View>
      ) : null}

      {(status === 'REJECTED' || status === 'RESUBMISSION_REQUIRED') && rejectionReason ? (
        <View style={styles.reasonBox}>
          <Text style={styles.reasonTitle}>Reason &amp; correction instructions</Text>
          <Text style={styles.reasonText}>{rejectionReason}</Text>
        </View>
      ) : null}

      {needsAction && onStartOrResubmit ? (
        <Pressable
          onPress={onStartOrResubmit}
          accessibilityRole="button"
          accessibilityLabel={
            status === 'NOT_STARTED' ? 'Start identity verification' : 'Resubmit documents'
          }
          style={[mobileStyles.buttonBase, mobileStyles.primaryButton]}
        >
          <Text style={mobileStyles.buttonTextLight}>
            {status === 'NOT_STARTED' ? 'Start Verification' : 'Resubmit Documents'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    borderRadius: ROZORA_RADII.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  description: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 14,
    lineHeight: 20,
    color: ROZORA_COLORS.text,
  },
  metaBox: {
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    borderRadius: ROZORA_RADII.md,
    backgroundColor: ROZORA_COLORS.background,
    padding: 10,
    gap: 2,
  },
  metaLabel: {
    fontSize: 12,
    color: ROZORA_COLORS.textMuted,
  },
  metaValue: {
    fontSize: 15,
    fontWeight: '800',
    color: ROZORA_COLORS.primaryDark,
  },
  reasonBox: {
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: ROZORA_RADII.md,
    backgroundColor: '#FEF2F2',
    padding: 10,
    gap: 2,
  },
  reasonTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: ROZORA_COLORS.danger,
  },
  reasonText: {
    fontSize: 13,
    lineHeight: 19,
    color: ROZORA_COLORS.text,
  },
});
