import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { MOBILE_TYPOGRAPHY, ROZORA_COLORS, ROZORA_RADII, mobileStyles } from '../theme';

export function SkeletonList({ count = 3, label }: { count?: number; label: string }) {
  const opacity = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    let active = true;
    let loop: Animated.CompositeAnimation | null = null;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (!active || reduceMotion) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(opacity, { toValue: 1, duration: 650, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.45, duration: 650, useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => {
      active = false;
      loop?.stop();
    };
  }, [opacity]);

  return (
    <View style={{ gap: 12 }} accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: count }).map((_, index) => (
        <Animated.View key={index} style={[mobileStyles.card, styles.skeletonCard, { opacity }]}>
          <View style={styles.row}>
            <View style={styles.dot} />
            <View style={[styles.bar, { width: '58%', height: 16 }]} />
          </View>
          <View style={[styles.bar, { width: '32%', height: 12 }]} />
          <View style={[styles.bar, { width: '78%', height: 13 }]} />
          <View style={[styles.bar, { width: '44%', height: 12 }]} />
        </Animated.View>
      ))}
    </View>
  );
}

export function EmptyStateCard({
  title,
  body,
  actionLabel,
  onAction,
}: {
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={[mobileStyles.card, styles.emptyCard]}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={[mobileStyles.buttonBase, mobileStyles.primaryButton, styles.emptyButton]}
        >
          <Text style={mobileStyles.buttonTextLight}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  skeletonCard: {
    gap: 10,
    minHeight: 118,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#E2E8F0',
  },
  bar: {
    borderRadius: ROZORA_RADII.sm,
    backgroundColor: '#E2E8F0',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    ...MOBILE_TYPOGRAPHY.cardTitle,
    color: ROZORA_COLORS.text,
    textAlign: 'center',
  },
  emptyBody: {
    ...MOBILE_TYPOGRAPHY.muted,
    textAlign: 'center',
    lineHeight: 20,
    maxWidth: 300,
  },
  emptyButton: {
    marginTop: 6,
    paddingHorizontal: 20,
  },
});
