import * as DocumentPicker from 'expo-document-picker';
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

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export interface PickedDocumentFile {
  name: string;
  uri: string;
  mimeType: string;
  size?: number;
}

export interface ManualSubmissionPayload {
  documentType: ManualDocumentType;
  documentNumberRef?: string;
  frontFileName: string;
  frontFile: PickedDocumentFile;
  backFileName?: string;
  backFile?: PickedDocumentFile;
}

interface ManualDocumentSubmissionCardProps {
  busy: boolean;
  error: string | null;
  submittedReference: string | null;
  onSubmit: (payload: ManualSubmissionPayload) => void;
}

function formatFileSize(bytes?: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ManualDocumentSubmissionCard({
  busy,
  error,
  submittedReference,
  onSubmit,
}: ManualDocumentSubmissionCardProps) {
  const [selectedType, setSelectedType] = useState<ManualDocumentType>('VOTER_ID');
  const [docNumber, setDocNumber] = useState('');
  const [frontFile, setFrontFile] = useState<PickedDocumentFile | null>(null);
  const [backFile, setBackFile] = useState<PickedDocumentFile | null>(null);
  const [pickingSide, setPickingSide] = useState<'front' | 'back' | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const activeSpec = DOC_TYPES.find((item) => item.id === selectedType) ?? DOC_TYPES[0]!;

  async function pickFile(side: 'front' | 'back') {
    if (busy || pickingSide) return;
    setLocalError(null);
    setPickingSide(side);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ALLOWED_MIME_TYPES,
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) {
        return;
      }
      const asset = result.assets[0];
      const mimeType = asset.mimeType ?? 'application/octet-stream';
      if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
        setLocalError('Only JPG, PNG, WebP images or PDF files are allowed.');
        return;
      }
      if (asset.size !== undefined && asset.size > MAX_FILE_BYTES) {
        setLocalError('Selected file exceeds the 5 MB size limit.');
        return;
      }
      const picked: PickedDocumentFile = {
        name: asset.name,
        uri: asset.uri,
        mimeType,
        size: asset.size,
      };
      if (side === 'front') setFrontFile(picked);
      else setBackFile(picked);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not open file picker.');
    } finally {
      setPickingSide(null);
    }
  }

  function handleValidateAndSubmit() {
    setLocalError(null);
    if (!frontFile) {
      setLocalError('Please upload a front-side document image or PDF.');
      return;
    }
    if (activeSpec.backRequired && !backFile) {
      setLocalError(`Please upload a back-side document image or PDF for ${activeSpec.label}.`);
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
      frontFileName: frontFile.name,
      frontFile,
      ...(backFile ? { backFileName: backFile.name, backFile } : {}),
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
        Upload clear media or PDF files: JPG, PNG, WebP, or PDF · max 5 MB each.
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

      {/* Front-side media / PDF upload */}
      <Text style={styles.label}>Front-side file (required)</Text>
      {frontFile ? (
        <View style={styles.fileCard}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.fileName} numberOfLines={1}>
              {frontFile.name}
            </Text>
            <Text style={styles.metaText}>
              {frontFile.mimeType}
              {frontFile.size ? ` · ${formatFileSize(frontFile.size)}` : ''}
            </Text>
          </View>
          <Pressable
            onPress={() => void pickFile('front')}
            disabled={busy}
            style={styles.changeBtn}
            accessibilityRole="button"
            accessibilityLabel="Change front-side file"
          >
            <Text style={styles.changeBtnText}>Change</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => void pickFile('front')}
          disabled={busy || pickingSide !== null}
          accessibilityRole="button"
          accessibilityLabel="Upload front-side image or PDF"
          style={styles.uploadBtn}
        >
          <Text style={styles.uploadBtnText}>
            {pickingSide === 'front' ? 'Opening picker...' : 'Upload Front (Image / PDF)'}
          </Text>
        </Pressable>
      )}

      {/* Back-side media / PDF upload */}
      <Text style={styles.label}>
        Back-side file ({activeSpec.backRequired ? 'required' : 'optional'})
      </Text>
      {backFile ? (
        <View style={styles.fileCard}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.fileName} numberOfLines={1}>
              {backFile.name}
            </Text>
            <Text style={styles.metaText}>
              {backFile.mimeType}
              {backFile.size ? ` · ${formatFileSize(backFile.size)}` : ''}
            </Text>
          </View>
          <Pressable
            onPress={() => void pickFile('back')}
            disabled={busy}
            style={styles.changeBtn}
            accessibilityRole="button"
            accessibilityLabel="Change back-side file"
          >
            <Text style={styles.changeBtnText}>Change</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => void pickFile('back')}
          disabled={busy || pickingSide !== null}
          accessibilityRole="button"
          accessibilityLabel="Upload back-side image or PDF"
          style={styles.uploadBtn}
        >
          <Text style={styles.uploadBtnText}>
            {pickingSide === 'back' ? 'Opening picker...' : 'Upload Back (Image / PDF)'}
          </Text>
        </Pressable>
      )}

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
  uploadBtn: {
    minHeight: MOBILE_TOUCH_TARGET_DP,
    borderRadius: ROZORA_RADII.md,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: ROZORA_COLORS.primary,
    backgroundColor: ROZORA_COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  uploadBtnText: {
    color: ROZORA_COLORS.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  fileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    borderRadius: ROZORA_RADII.md,
    backgroundColor: ROZORA_COLORS.background,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '700',
    color: ROZORA_COLORS.text,
  },
  changeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: ROZORA_RADII.sm,
    borderWidth: 1,
    borderColor: ROZORA_COLORS.primary,
  },
  changeBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: ROZORA_COLORS.primary,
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
