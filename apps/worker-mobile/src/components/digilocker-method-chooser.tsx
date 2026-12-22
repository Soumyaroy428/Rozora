import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MOBILE_TYPOGRAPHY, ROZORA_COLORS, ROZORA_RADII } from '../theme';

export type PersonalDetailsMethod = 'DIGILOCKER' | 'MANUAL';

interface DigiLockerMethodChooserProps {
  selected: PersonalDetailsMethod;
  digilockerAvailable: boolean;
  digilockerMode: 'meripehchaan' | 'sandbox' | 'unconfigured';
  onSelect: (method: PersonalDetailsMethod) => void;
}

export function DigiLockerMethodChooser({
  selected,
  digilockerAvailable,
  digilockerMode,
  onSelect,
}: DigiLockerMethodChooserProps) {
  const modeLabel =
    digilockerMode === 'meripehchaan'
      ? 'Official connection available'
      : digilockerMode === 'sandbox'
        ? 'Development sandbox mode'
        : 'Unavailable — use manual entry';

  const modeBadgeColor =
    digilockerMode === 'meripehchaan'
      ? ROZORA_COLORS.success
      : digilockerMode === 'sandbox'
        ? ROZORA_COLORS.warning
        : ROZORA_COLORS.textMuted;

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => onSelect('DIGILOCKER')}
        accessibilityRole="button"
        accessibilityLabel="Option A: Continue with DigiLocker"
        accessibilityState={{ selected: selected === 'DIGILOCKER' }}
        style={[
          styles.optionCard,
          selected === 'DIGILOCKER' && styles.optionCardSelected,
          !digilockerAvailable && styles.optionCardMuted,
        ]}
      >
        <View style={styles.headerRow}>
          <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Continue with DigiLocker</Text>
          <View style={[styles.badge, { borderColor: modeBadgeColor }]}>
            <Text style={[styles.badgeText, { color: modeBadgeColor }]}>{modeLabel}</Text>
          </View>
        </View>
        <Text style={styles.body}>
          Fetch supported personal details faster through authorised DigiLocker access. You choose
          which documents to share and can review every field before saving.
        </Text>
        <Text style={styles.footnote}>
          Authorised access only · You stay in control of document sharing
        </Text>
      </Pressable>

      <Pressable
        onPress={() => onSelect('MANUAL')}
        accessibilityRole="button"
        accessibilityLabel="Option B: Enter details manually"
        accessibilityState={{ selected: selected === 'MANUAL' }}
        style={[styles.optionCard, selected === 'MANUAL' && styles.optionCardSelected]}
      >
        <View style={styles.headerRow}>
          <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Enter Details Manually</Text>
          <View style={[styles.badge, { borderColor: ROZORA_COLORS.primary }]}>
            <Text style={[styles.badgeText, { color: ROZORA_COLORS.primary }]}>
              Always available
            </Text>
          </View>
        </View>
        <Text style={styles.body}>
          Type your full name, year of birth, gender, and address directly. You can use this even if
          DigiLocker is unavailable or missing a document.
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  optionCard: {
    borderWidth: 1.5,
    borderColor: ROZORA_COLORS.border,
    borderRadius: ROZORA_RADII.md,
    backgroundColor: ROZORA_COLORS.surface,
    padding: 14,
    gap: 6,
  },
  optionCardSelected: {
    borderColor: ROZORA_COLORS.primary,
    backgroundColor: ROZORA_COLORS.primaryLight,
  },
  optionCardMuted: {
    opacity: 0.9,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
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
  body: {
    ...MOBILE_TYPOGRAPHY.body,
    fontSize: 14,
    lineHeight: 20,
  },
  footnote: {
    ...MOBILE_TYPOGRAPHY.muted,
    fontSize: 12,
    fontWeight: '600',
  },
});
