import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  MOBILE_TOUCH_TARGET_DP,
  MOBILE_TYPOGRAPHY,
  ROZORA_COLORS,
  ROZORA_RADII,
  mobileStyles,
} from '../theme';

export type ManualDocumentType =
  'VOTER_ID' | 'DRIVING_LICENCE' | 'PASSPORT' | 'AADHAAR_OPTIONAL' | 'OTHER';

interface DocTypeOption {
  id: ManualDocumentType;
  label: string;
  backRequired: boolean;
  hint: string;
}

const DOC_TYPES: readonly DocTypeOption[] = [
  {
    id: 'VOTER_ID',
    label: 'Voter ID',
    backRequired: true,
    hint: 'Front & back clear photo or PDF',
  },
  {
    id: 'DRIVING_LICENCE',
    label: 'Driving Licence',
    backRequired: true,
    hint: 'Front & back clear photo or PDF',
  },
  { id: 'PASSPORT', label: 'Passport', backRequired: false, hint: 'Photo page required' },
  {
    id: 'AADHAAR_OPTIONAL',
    label: 'Aadhaar (optional)',
    backRequired: true,
    hint: 'Only where legally permitted · masked copy preferred',
  },
  {
    id: 'OTHER',
    label: 'Other approved ID',
    backRequired: false,
    hint: 'Government-issued identity evidence',
  },
] as const;

export interface ManualSubmissionPayload {
  documentType: ManualDocumentType;
  documentNumberRef?: string;
  frontFileName: string;
  backFileName?: string;
}

interface ManualDocumentSubmissionCardProps {
  busy: boolean;
  error: string | null;
  submittedReference: string | null;
  onSubmit: (payload: ManualSubmissionPayload) => void;
}

export function ManualDocumentSubmissionCard({
  busy,
  error,
  submittedReference,
  onSubmit,
}: ManualDocumentSubmissionCardProps) {
  const [selectedType, setSelectedType] = useState<ManualDocumentType>('VOTER_ID');
  const [docNumber, setDocNumber] = useState('');
  const [frontFileName, setFrontFileName] = useState('');
  const [backFileName, setBackFileName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const activeSpec = DOC_TYPES.find((item) => item.id === selectedType) ?? DOC_TYPES[0]!;

  function handleValidateAndSubmit() {
    setLocalError(null);
    const trimmedFront = frontFileName.trim();
    const trimmedBack = backFileName.trim();
    if (!trimmedFront) {
      setLocalError(
        'Please provide or select a front-side document file (JPG, PNG, WebP, or PDF).',
      );
      return;
    }
    if (!/\.(jpe?g|png|webp|pdf)$/i.test(trimmedFront)) {
      setLocalError('Front file must be a JPG, PNG, WebP, or PDF file.');
      return;
    }
    if (activeSpec.backRequired && !trimmedBack) {
      setLocalError(`Back-side file is required for ${activeSpec.label}.`);
      return;
    }
    if (trimmedBack && !/\.(jpe?g|png|webp|pdf)$/i.test(trimmedBack)) {
      setLocalError('Back file must be a JPG, PNG, WebP, or PDF file.');
      return;
    }
    const trimmedNum = docNumber.trim();
    if (selectedType === 'AADHAAR_OPTIONAL' && /^\d{12}$/.test(trimmedNum.replace(/\s+/g, ''))) {
      setLocalError('For privacy, do not enter a full 12-digit Aadhaar number.');
      return;
    }
    onSubmit({
      documentType: selectedType,
      ...(trimmedNum ? { documentNumberRef: trimmedNum } : {}),
      frontFileName: trimmedFront,
      ...(trimmedBack ? { backFileName: trimmedBack } : {}),
    });
  }

  if (submittedReference) {
    return (
      <View style={[mobileStyles.card, styles.container]}>
        <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Submission received</Text>
        <Text style={mobileStyles.successText}>Status: PENDING (Awaiting Admin Review)</Text>
        <Text style={styles.body}>
          Your identity verification request has been submitted. Uploading a document does not mark
          you verified — an authorized Rozora administrator will review it.
        </Text>
        <View style={styles.refBox}>
          <Text style={styles.metaText}>Verification Reference</Text>
          <Text style={[styles.refText, MOBILE_TYPOGRAPHY.tabular]}>{submittedReference}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[mobileStyles.card, styles.container]}>
      <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Manual Document Verification</Text>
      <Text style={styles.metaText}>
        Supported formats: JPG, PNG, WebP, or PDF · max 5 MB per file.
      </Text>

      <Text style={styles.label}>Select identity document type</Text>
      <View style={styles.chipWrap}>
        {DOC_TYPES.map((item) => {
          const selected = item.id === selectedType;
          return (
            <Pressable
              key={item.id}
              onPress={() => {
                setSelectedType(item.id);
                setLocalError(null);
              }}
              disabled={busy}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: busy }}
              accessibilityLabel={`Select ${item.label}`}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {item.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.metaText}>{activeSpec.hint}</Text>

      <Text style={styles.label}>Document reference / number (optional)</Text>
      <TextInput
        value={docNumber}
        onChangeText={setDocNumber}
        placeholder={
          selectedType === 'AADHAAR_OPTIONAL'
            ? 'Last 4 digits only (optional)'
            : 'Optional reference number'
        }
        placeholderTextColor={ROZORA_COLORS.textMuted}
        editable={!busy}
        maxLength={40}
        style={mobileStyles.input}
        accessibilityLabel="Optional document number"
      />

      <Text style={styles.label}>Front-side file (required)</Text>
      <TextInput
        value={frontFileName}
        onChangeText={setFrontFileName}
        placeholder="e.g. voter-id-front.jpg"
        placeholderTextColor={ROZORA_COLORS.textMuted}
        autoCapitalize="none"
        editable={!busy}
        style={mobileStyles.input}
        accessibilityLabel="Front-side document file name"
      />

      <Text style={styles.label}>
        Back-side file ({activeSpec.backRequired ? 'required' : 'optional'})
      </Text>
      <TextInput
        value={backFileName}
        onChangeText={setBackFileName}
        placeholder="e.g. voter-id-back.jpg"
        placeholderTextColor={ROZORA_COLORS.textMuted}
        autoCapitalize="none"
        editable={!busy}
        style={mobileStyles.input}
        accessibilityLabel="Back-side document file name"
      />

      {(localError || error) && (
        <Text style={mobileStyles.errorText} accessibilityLiveRegion="polite">
          {localError || error}
        </Text>
      )}

      {busy && <ActivityIndicator color={ROZORA_COLORS.primary} />}

      <Pressable
        onPress={handleValidateAndSubmit}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Submit documents for manual verification"
        accessibilityState={{ disabled: busy }}
        style={[mobileStyles.buttonBase, mobileStyles.primaryButton, busy && { opacity: 0.55 }]}
      >
        <Text style={mobileStyles.buttonTextLight}>
          {busy ? 'Submitting for review...' : 'Submit for Manual Review'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  body: {
    ...MOBILE_TYPOGRAPHY.body,
    fontSize: 14,
    lineHeight: 20,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: ROZORA_COLORS.text,
    marginTop: 2,
  },
  metaText: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: MOBILE_TOUCH_TARGET_DP - 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: ROZORA_RADII.full,
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    backgroundColor: ROZORA_COLORS.surface,
    justifyContent: 'center',
  },
  chipSelected: {
    borderColor: ROZORA_COLORS.primary,
    backgroundColor: ROZORA_COLORS.primaryLight,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: ROZORA_COLORS.text,
  },
  chipTextSelected: {
    color: ROZORA_COLORS.primaryDark,
    fontWeight: '700',
  },
  refBox: {
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    borderRadius: ROZORA_RADII.md,
    backgroundColor: ROZORA_COLORS.background,
    padding: 12,
    gap: 2,
  },
  refText: {
    fontSize: 16,
    fontWeight: '800',
    color: ROZORA_COLORS.primaryDark,
  },
});
