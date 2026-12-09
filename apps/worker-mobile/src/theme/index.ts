import { Platform, StyleSheet } from 'react-native';
import { ROZORA_COLORS, ROZORA_RADII, ROZORA_SPACING } from '@rozora/constants';

export { ROZORA_COLORS, ROZORA_RADII, ROZORA_SPACING };

export const MOBILE_TOUCH_TARGET_DP = 48;

export const MOBILE_TYPOGRAPHY = {
  heading: {
    fontSize: 24,
    fontWeight: '800' as const,
    color: ROZORA_COLORS.text,
  },
  title: {
    fontSize: 22,
    fontWeight: '800' as const,
    color: ROZORA_COLORS.text,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700' as const,
    color: ROZORA_COLORS.text,
  },
  body: {
    fontSize: 15,
    color: ROZORA_COLORS.text,
  },
  muted: {
    fontSize: 14,
    color: ROZORA_COLORS.textMuted,
  },
  tabular: {
    fontVariant: ['tabular-nums' as const],
  },
};

export const mobileStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ROZORA_COLORS.background,
  },
  scrollContent: {
    padding: ROZORA_SPACING.md + 4,
    backgroundColor: ROZORA_COLORS.background,
    flexGrow: 1,
    gap: ROZORA_SPACING.sm + 4,
  },
  input: {
    minHeight: MOBILE_TOUCH_TARGET_DP,
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    backgroundColor: ROZORA_COLORS.surface,
    color: ROZORA_COLORS.text,
    paddingHorizontal: ROZORA_SPACING.md - 2,
    paddingVertical: ROZORA_SPACING.sm + 4,
    borderRadius: ROZORA_RADII.md,
    fontSize: 15,
  },
  buttonBase: {
    minHeight: MOBILE_TOUCH_TARGET_DP,
    minWidth: MOBILE_TOUCH_TARGET_DP,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: ROZORA_SPACING.md,
    borderRadius: ROZORA_RADII.md,
  },
  primaryButton: {
    backgroundColor: ROZORA_COLORS.primary,
  },
  primaryDarkButton: {
    backgroundColor: ROZORA_COLORS.primaryDark,
  },
  successButton: {
    backgroundColor: ROZORA_COLORS.success,
  },
  secondaryButton: {
    backgroundColor: ROZORA_COLORS.surface,
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
  },
  buttonTextLight: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    textAlign: 'center',
  },
  buttonTextDark: {
    color: ROZORA_COLORS.text,
    fontWeight: '700',
    fontSize: 15,
    textAlign: 'center',
  },
  card: {
    backgroundColor: ROZORA_COLORS.surface,
    padding: ROZORA_SPACING.md,
    borderRadius: ROZORA_RADII.lg,
    borderWidth: 1,
    borderColor: ROZORA_COLORS.border,
    ...Platform.select({
      ios: {
        shadowColor: ROZORA_COLORS.text,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  errorText: {
    color: ROZORA_COLORS.danger,
    fontWeight: '600',
    fontSize: 14,
  },
  successText: {
    color: ROZORA_COLORS.success,
    fontWeight: '600',
    fontSize: 14,
  },
});
