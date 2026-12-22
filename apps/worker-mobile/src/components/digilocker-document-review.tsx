import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  ROZORA_COLORS,
  ROZORA_RADII,
  mobileStyles,
} from '../theme';
import { type DigiLockerCategory } from './digilocker-request-explanation';

export interface ReviewDocumentItem {
  id?: string;
  category: DigiLockerCategory;
  displayName: string;
  documentSource: 'DIGILOCKER_ISSUED' | 'DIGILOCKER_UPLOADED' | 'MANUAL_UPLOAD' | 'MANUAL_ENTRY';
  issuerName?: string;
  verificationStatus?: string;
  mismatchNote?: string | null;
}

interface DigiLockerDocumentReviewProps {
  documents: ReviewDocumentItem[];
  retrievalStatus: 'FULL' | 'PARTIAL' | 'EMPTY' | null;
  missingCategories: DigiLockerCategory[];
  onFlagMismatch?: (doc: ReviewDocumentItem, note: string) => void;
  onRemoveOptional?: (doc: ReviewDocumentItem) => void;
  onSwitchManual: () => void;
}

function statusBadgeLabel(status?: string): { text: string; color: string } {
  switch (status) {
    case 'VERIFIED':
      return { text: 'Verified', color: ROZORA_COLORS.success };
    case 'REJECTED':
      return { text: 'Rejected', color: ROZORA_COLORS.danger };
    case 'VERIFICATION_PENDING':
      return { text: 'Verification Pending', color: ROZORA_COLORS.warning };
    case 'ADDITIONAL_INFO_REQUIRED':
      return { text: 'Additional Info Required', color: ROZORA_COLORS.warning };
    default:
      return { text: 'Received', color: ROZORA_COLORS.primary };
  }
}

export function DigiLockerDocumentReview({
  documents,
  retrievalStatus,
  missingCategories,
  onFlagMismatch,
  onRemoveOptional,
  onSwitchManual,
}: DigiLockerDocumentReviewProps) {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  if (documents.length === 0 && !retrievalStatus) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Review imported details</Text>
      {retrievalStatus && (
        <Text style={MOBILE_TYPOGRAPHY.muted}>
          {retrievalStatus === 'FULL'
            ? 'All requested document categories were received.'
            : retrievalStatus === 'PARTIAL'
              ? `Some documents were unavailable. Missing: ${missingCategories.join(', ')}.`
              : 'No documents were available from DigiLocker. Switch to manual entry below.'}
        </Text>
      )}

      {documents.map((doc, idx) => {
        const key = doc.id ?? `${doc.category}-${doc.displayName}-${idx}`;
        const badge = statusBadgeLabel(doc.verificationStatus);
        const isOptional = doc.category !== 'IDENTITY';
        const isEditing = editingKey === key;

        return (
          <View key={key} style={styles.docCard}>
            <View style={styles.docHeader}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={MOBILE_TYPOGRAPHY.cardTitle}>{doc.displayName}</Text>
                <Text style={styles.metaText}>
                  {doc.category} · {doc.issuerName ?? 'DigiLocker'} ·{' '}
                  {doc.documentSource === 'DIGILOCKER_ISSUED' ? 'Issued document' : 'Uploaded'}
                </Text>
              </View>
              <View style={[styles.badge, { borderColor: badge.color }]}>
                <Text style={[styles.badgeText, { color: badge.color }]}>{badge.text}</Text>
              </View>
            </View>

            {doc.mismatchNote ? (
              <Text style={styles.mismatchText}>Mismatch flagged: {doc.mismatchNote}</Text>
            ) : null}

            <View style={styles.actionRow}>
              <Pressable
                onPress={() => {
                  setEditingKey(isEditing ? null : key);
                  setNoteDraft(doc.mismatchNote ?? '');
                }}
                accessibilityRole="button"
                accessibilityLabel={`Report mismatch for ${doc.displayName}`}
                style={styles.linkBtn}
              >
                <Text style={styles.linkText}>
                  {isEditing ? 'Close note' : 'Report incorrect info'}
                </Text>
              </Pressable>
              {isOptional && onRemoveOptional && (
                <Pressable
                  onPress={() => onRemoveOptional(doc)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove optional document ${doc.displayName}`}
                  style={styles.linkBtn}
                >
                  <Text style={styles.dangerLinkText}>Remove</Text>
                </Pressable>
              )}
            </View>

            {isEditing && (
              <View style={styles.mismatchBox}>
                <TextInput
                  value={noteDraft}
                  onChangeText={setNoteDraft}
                  placeholder="Describe what differs from your current details"
                  placeholderTextColor={ROZORA_COLORS.textMuted}
                  multiline
                  style={mobileStyles.input}
                  accessibilityLabel="Mismatch explanation"
                />
                <Pressable
                  onPress={() => {
                    if (noteDraft.trim().length >= 5 && onFlagMismatch) {
                      onFlagMismatch(doc, noteDraft.trim());
                    }
                    setEditingKey(null);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Save mismatch note"
                  style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
                >
                  <Text style={mobileStyles.buttonTextDark}>Save Mismatch Note</Text>
                </Pressable>
              </View>
            )}
          </View>
        );
      })}

      <Text style={styles.footnote}>
        Original issued documents are never modified. If you edit a field below that differs from an
        issued document, the discrepancy is flagged for verification.
      </Text>

      <Pressable
        onPress={onSwitchManual}
        accessibilityRole="button"
        accessibilityLabel="Switch to manual verification"
        style={[mobileStyles.buttonBase, mobileStyles.secondaryButton]}
      >
        <Text style={mobileStyles.buttonTextDark}>Switch to Manual Verification</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  docCard: {
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    borderRadius: ROZORA_RADII.md,
    backgroundColor: ROZORA_COLORS.background,
    padding: 12,
    gap: 6,
  },
  docHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  metaText: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 12,
  },
  badge: {
    borderWidth: 1,
    borderRadius: ROZORA_RADII.full,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  mismatchText: {
    fontSize: 12,
    color: ROZORA_COLORS.warning,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 2,
  },
  linkBtn: {
    minHeight: MOBILE_TOUCH_TARGET_DP / 1.5,
    justifyContent: 'center',
  },
  linkText: {
    fontSize: 13,
    fontWeight: '600',
    color: ROZORA_COLORS.primary,
  },
  dangerLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: ROZORA_COLORS.danger,
  },
  mismatchBox: {
    gap: 8,
    marginTop: 4,
  },
  footnote: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 12,
    lineHeight: 18,
  },
});
