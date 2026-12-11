import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { MOBILE_TOUCH_TARGET_DP, MOBILE_TYPOGRAPHY, mobileStyles, ROZORA_COLORS } from '../theme';

/**
 * Micro-SOP / shift instructions (CP-66).
 *
 * Backend contract (`@rozora/validators` `createShiftSchema`): `microSop` is
 * an array of strings (min 1, max 200 chars each, max 10 items, default
 * empty). Employers set it at shift creation; the nearby DTO carries it as
 * `unknown`, so parsing here is defensive: only non-blank strings render,
 * numbered in backend order. Empty/missing SOP shows an honest state —
 * instructions are never fabricated. Long lists collapse behind an
 * expand/collapse toggle (48dp target, accessible state) so detail screens
 * stay scannable.
 */
const COLLAPSED_COUNT = 3;

export function parseSopLines(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function ShiftInstructions({ microSop }: { microSop: unknown }) {
  const [expanded, setExpanded] = useState(false);
  const lines = parseSopLines(microSop);
  const showToggle = lines.length > COLLAPSED_COUNT;
  const visible = expanded || !showToggle ? lines : lines.slice(0, COLLAPSED_COUNT);

  return (
    <View style={[mobileStyles.card, { gap: 10 }]}>
      <Text style={MOBILE_TYPOGRAPHY.cardTitle}>Shift instructions</Text>
      {lines.length === 0 ? (
        <Text style={MOBILE_TYPOGRAPHY.muted}>
          No specific instructions were provided for this shift. Arrive at the store and follow
          in-store guidance.
        </Text>
      ) : (
        <>
          {visible.map((line, index) => (
            <View
              key={`${index}-${line}`}
              style={{ flexDirection: 'row', gap: 10 }}
              accessibilityLabel={`Step ${index + 1}: ${line}`}
            >
              <Text
                style={[
                  MOBILE_TYPOGRAPHY.body,
                  MOBILE_TYPOGRAPHY.tabular,
                  { color: ROZORA_COLORS.primary, fontWeight: '700' },
                ]}
              >
                {index + 1}.
              </Text>
              <Text style={{ ...MOBILE_TYPOGRAPHY.body, flex: 1, lineHeight: 22 }}>{line}</Text>
            </View>
          ))}
          {showToggle && (
            <Pressable
              onPress={() => setExpanded((prev) => !prev)}
              accessibilityRole="button"
              accessibilityLabel={
                expanded
                  ? `Show fewer instructions, ${lines.length} total`
                  : `Show all ${lines.length} instructions`
              }
              accessibilityState={{ expanded }}
              style={[
                mobileStyles.buttonBase,
                mobileStyles.secondaryButton,
                { alignSelf: 'flex-start', minHeight: MOBILE_TOUCH_TARGET_DP },
              ]}
            >
              <Text style={mobileStyles.buttonTextDark}>
                {expanded ? 'Show fewer' : `Show all ${lines.length} instructions`}
              </Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}
