import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import Animated, {
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { PlatformScreen } from './PlatformScreen';
import { PLATFORMS } from './platforms';
import { AllSettings, loadFlag, setFlag } from './storage';
import { radius, theme } from './theme';
import { Ionicons, PlatformIcon } from './ui';

// All the apps side by side, like pages. Swipe the top bar left/right to move
// between them. Swiping right on the first one slides back to Home.
// Apps you've opened stay loaded, so switching back is instant.

type Props = {
  platformId: string;
  visible: boolean;
  // 0 = fully on screen, screen width = slid off to the right (Home shows through).
  slide: SharedValue<number>;
  settings: AllSettings;
  startUrlFor: (platformId: string) => string;
  onUrlChange: (platformId: string, url: string) => void;
  onSwitch: (platformId: string) => void;
  onClose: () => void;
};

export const SPRING = { damping: 26, stiffness: 260, mass: 0.9, overshootClamping: true };
const LAST = PLATFORMS.length - 1;

export function AppPager({ platformId, visible, slide, settings, startUrlFor, onUrlChange, onSwitch, onClose }: Props) {
  const { width } = useWindowDimensions();
  const index = Math.max(0, PLATFORMS.findIndex((p) => p.id === platformId));

  // Horizontal position of the row of pages, and where it was when the finger went down.
  const offset = useSharedValue(-index * width);
  const startOffset = useSharedValue(0);
  const startSlide = useSharedValue(0);
  const settledIndex = useSharedValue(index);

  // Only build a page's WebView once you've been near it.
  const [loaded, setLoaded] = useState<Set<string>>(() => new Set([platformId]));
  const load = (ids: string[]) =>
    setLoaded((prev) => (ids.every((id) => prev.has(id)) ? prev : new Set([...prev, ...ids])));

  useEffect(() => load([platformId]), [platformId]);

  // Keep the row lined up when the app changes from outside (opening a different one from Home).
  // (If the change came from a swipe, the row is already gliding there; leave it alone.)
  const wasVisible = useRef(visible);
  const lastWidth = useRef(width);
  useEffect(() => {
    const target = -index * width;
    const fromSwipe = settledIndex.value === index && lastWidth.current === width;
    settledIndex.value = index;
    if (!wasVisible.current || lastWidth.current !== width) offset.value = target; // jump, no animation
    else if (!fromSwipe) offset.value = withSpring(target, SPRING);
    wasVisible.current = visible;
    lastWidth.current = width;
  }, [index, width, visible]);

  // The swipe gestures are built once, so they call the latest props through this ref.
  const handlers = useRef({ onSwitch, onClose });
  handlers.current = { onSwitch, onClose };

  const preloadNeighbors = (i: number) =>
    load([PLATFORMS[i - 1]?.id, PLATFORMS[i + 1]?.id].filter((id): id is string => !!id));

  const finishSwipe = (i: number) => {
    Haptics.selectionAsync().catch(() => {});
    handlers.current.onSwitch(PLATFORMS[i].id);
  };

  const closeFromSwipe = () => {
    Haptics.selectionAsync().catch(() => {});
    handlers.current.onClose();
  };

  // One gesture per page header (a gesture can only be attached to one view).
  const swipes = useMemo(
    () =>
      PLATFORMS.map(() =>
        Gesture.Pan()
          .activeOffsetX([-12, 12]) // horizontal drags only...
          .failOffsetY([-14, 14]) // ...so vertical drags and taps still work normally
          .onStart(() => {
            startOffset.value = offset.value;
            startSlide.value = slide.value;
            scheduleOnRN(preloadNeighbors, settledIndex.value);
          })
          .onUpdate((e) => {
            const x = startOffset.value + e.translationX;
            const min = -LAST * width;
            if (x > 0) {
              // Past the first app: drag the whole pager off to reveal Home.
              offset.value = 0;
              slide.value = Math.max(0, startSlide.value + x);
            } else if (x < min) {
              offset.value = min + (x - min) * 0.3; // rubber band at the end
            } else {
              offset.value = x;
              slide.value = 0;
            }
          })
          .onEnd((e) => {
            const v = e.velocityX;
            // Revealing Home: close if dragged far enough or flicked.
            if (slide.value > 0) {
              if (slide.value > width * 0.3 || v > 600) {
                slide.value = withTiming(width, { duration: 220 });
                scheduleOnRN(closeFromSwipe);
              } else {
                slide.value = withSpring(0, SPRING);
              }
              return;
            }
            const from = settledIndex.value;
            const moved = -(offset.value / width) - from; // pages moved, e.g. 0.4
            let to = from;
            if (moved > 0.3 || v < -500) to = from + 1;
            else if (moved < -0.3 || v > 500) to = from - 1;
            to = Math.min(LAST, Math.max(0, to));
            offset.value = withSpring(-to * width, { ...SPRING, velocity: v });
            if (to !== from) {
              settledIndex.value = to;
              scheduleOnRN(finishSwipe, to);
            }
          }),
      ),
    [width],
  );

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.row, { width: width * PLATFORMS.length }, rowStyle]}>
        {PLATFORMS.map((p, i) => (
          <View key={p.id} style={{ width }}>
            {loaded.has(p.id) ? (
              <PlatformScreen
                // Remount when its filters change, so new settings apply right away.
                key={JSON.stringify(settings[p.id] ?? {})}
                platform={p}
                settings={settings[p.id] ?? {}}
                startUrl={startUrlFor(p.id)}
                onUrlChange={(url) => onUrlChange(p.id, url)}
                onClose={onClose}
                active={visible && i === index}
                swipe={swipes[i]}
              />
            ) : (
              <Placeholder platformId={p.id} />
            )}
          </View>
        ))}
      </Animated.View>
      <SwipeHint visible={visible} />
    </View>
  );
}

// What a page shows for the split second before its site starts loading.
function Placeholder({ platformId }: { platformId: string }) {
  const p = PLATFORMS.find((x) => x.id === platformId)!;
  return (
    <View style={styles.placeholder}>
      <PlatformIcon platform={p} size={72} />
      <Text style={styles.placeholderText}>{p.name}</Text>
    </View>
  );
}

// Shown once, the first time you open an app, so you know the bar swipes.
function SwipeHint({ visible }: { visible: boolean }) {
  const insets = useSafeAreaInsets();
  const opacity = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: (1 - opacity.value) * -8 }],
  }));

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    loadFlag('swipeHint').then((seen) => {
      if (seen || cancelled) return;
      setFlag('swipeHint');
      opacity.value = withTiming(1, { duration: 300 });
      setTimeout(() => (opacity.value = withTiming(0, { duration: 400 })), 3500);
    });
    return () => {
      cancelled = true;
    };
  }, [visible]);

  return (
    <Animated.View pointerEvents="none" style={[styles.hint, { top: insets.top + 64 }, style]}>
      <Ionicons name="swap-horizontal" size={16} color={theme.accent} />
      <Text style={styles.hintText}>Swipe the top bar to switch apps</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg, overflow: 'hidden' },
  row: { flex: 1, flexDirection: 'row' },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: theme.bg,
  },
  placeholderText: { color: theme.muted, fontSize: 17, fontWeight: '600' },
  hint: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.cardHigh,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.line,
  },
  hintText: { color: theme.text, fontSize: 14, fontWeight: '600' },
});
