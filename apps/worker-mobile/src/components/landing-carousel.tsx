import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Image,
  ImageSourcePropType,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { ROZORA_COLORS, ROZORA_RADII } from '@rozora/constants';

export interface LandingSlide {
  source: ImageSourcePropType;
  caption: string;
  accessibilityLabel: string;
}

const AUTOPLAY_MS = 4500;

/**
 * Hero image carousel for the worker landing:
 * auto-advance, pause on interaction/reduced-motion, arrows + dots,
 * horizontal swipe. Pure React Native (no new native dependency).
 */
export function LandingCarousel({ slides }: { slides: readonly LandingSlide[] }) {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  const goTo = useCallback(
    (next: number) => {
      setIndex(((next % slides.length) + slides.length) % slides.length);
    },
    [slides.length],
  );

  useEffect(() => {
    if (slides.length < 2) return;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled || reduceMotion) return;
      timer = setInterval(() => {
        setIndex((current) => (current + 1) % slides.length);
      }, AUTOPLAY_MS);
    });
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [slides.length, index]);

  if (slides.length === 0) return null;

  const active = slides[index] ?? slides[0]!;
  // Full-bleed width; height follows the source aspect (1152x864 ~ 4:3) so
  // `contain` never crops — the whole photo stays visible on any screen.
  const height = Math.round(Math.min(width, 640) * 0.75);

  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel={`Rozora moments, image ${index + 1} of ${slides.length}: ${active.caption}`}
      accessibilityActions={[
        { name: 'increment', label: 'Next image' },
        { name: 'decrement', label: 'Previous image' },
      ]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') goTo(index + 1);
        if (event.nativeEvent.actionName === 'decrement') goTo(index - 1);
      }}
      onTouchStart={(event) => {
        touchStartX.current = event.nativeEvent.pageX;
      }}
      onTouchEnd={(event) => {
        const start = touchStartX.current;
        touchStartX.current = null;
        if (start === null) return;
        const delta = event.nativeEvent.pageX - start;
        if (Math.abs(delta) < 40) return;
        goTo(delta < 0 ? index + 1 : index - 1);
      }}
      style={[styles.frame, { height }]}
    >
      {slides.map((slide, i) =>
        i === index ? (
          <Image
            key={slide.caption}
            source={slide.source}
            accessibilityLabel={slide.accessibilityLabel}
            resizeMode="contain"
            style={StyleSheet.absoluteFill}
          />
        ) : null,
      )}

      {slides.length > 1 ? (
        <>
          <Pressable
            onPress={() => goTo(index - 1)}
            accessibilityRole="button"
            accessibilityLabel="Previous image"
            hitSlop={8}
            style={({ pressed }) => [styles.arrow, styles.arrowLeft, pressed && styles.pressed]}
          >
            <Text style={styles.arrowGlyph}>‹</Text>
          </Pressable>
          <Pressable
            onPress={() => goTo(index + 1)}
            accessibilityRole="button"
            accessibilityLabel="Next image"
            hitSlop={8}
            style={({ pressed }) => [styles.arrow, styles.arrowRight, pressed && styles.pressed]}
          >
            <Text style={styles.arrowGlyph}>›</Text>
          </Pressable>

          <View style={styles.overlay}>
            <Text style={styles.caption}>{active.caption}</Text>
            <View style={styles.dots}>
              {slides.map((slide, i) => (
                <Pressable
                  key={slide.caption}
                  onPress={() => goTo(i)}
                  accessibilityRole="button"
                  accessibilityLabel={`Show image ${i + 1}: ${slide.caption}`}
                  accessibilityState={{ selected: i === index }}
                  hitSlop={8}
                  style={[styles.dotHit, i === index ? styles.dotActiveHit : styles.dotInactiveHit]}
                />
              ))}
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#FFE4F3',
  },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -20,
    width: 40,
    height: 40,
    borderRadius: ROZORA_RADII.full,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: 10 },
  arrowRight: { right: 10 },
  pressed: { opacity: 0.7 },
  arrowGlyph: { fontSize: 26, lineHeight: 28, fontWeight: '700', color: ROZORA_COLORS.text },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    gap: 8,
    paddingBottom: 12,
  },
  caption: {
    backgroundColor: 'rgba(0,0,0,0.45)',
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: ROZORA_RADII.full,
    overflow: 'hidden',
  },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dotHit: { height: 10, borderRadius: ROZORA_RADII.full },
  dotActiveHit: { width: 24, backgroundColor: '#FFFFFF' },
  dotInactiveHit: { width: 10, backgroundColor: 'rgba(255,255,255,0.65)' },
});
