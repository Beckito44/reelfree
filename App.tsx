import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { AppPager, SPRING } from './src/AppPager';
import { HomeScreen } from './src/HomeScreen';
import { findPlatform, PLATFORMS } from './src/platforms';
import { SettingsScreen } from './src/SettingsScreen';
import {
  AllSettings,
  loadLastUrls,
  loadScreen,
  loadSettings,
  saveLastUrl,
  saveScreen,
  saveSettings,
  Screen,
} from './src/storage';
import { theme } from './src/theme';

// Screens are stacked: Home at the bottom, with Settings and the apps sliding in over it
// from the right. Each layer's position is a number: 0 = on screen, width = off to the right.

export default function App() {
  const { width } = useWindowDimensions();
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [settings, setSettings] = useState<AllSettings>({});
  // The app the pager shows. Kept while you're on Home so reopening is instant.
  const [pagerId, setPagerId] = useState<string | null>(null);
  // Last page per platform. A ref, because changing it shouldn't re-render anything.
  const lastUrls = useRef<Record<string, string>>({});
  // Bumped when you come back Home so its time counter refreshes.
  const [homeRefresh, setHomeRefresh] = useState(0);

  const pagerSlide = useSharedValue(width);
  const settingsSlide = useSharedValue(width);

  // Restore everything before showing a screen, so Home doesn't flash first.
  useEffect(() => {
    Promise.all([loadSettings(), loadScreen(), loadLastUrls(PLATFORMS.map((p) => p.id))]).then(
      ([s, saved, urls]) => {
        setSettings(s);
        lastUrls.current = urls;
        if (saved?.name === 'platform' && findPlatform(saved.id)) {
          setScreen(saved);
          setPagerId(saved.id);
          pagerSlide.value = 0; // already open, no slide-in on launch
        } else if (saved?.name === 'settings') {
          setScreen(saved);
          settingsSlide.value = 0;
        }
        setReady(true);
      },
    );
  }, []);

  useEffect(() => {
    if (!ready) return;
    saveScreen(screen);
    pagerSlide.value =
      screen.name === 'platform' ? withSpring(0, SPRING) : withTiming(width, { duration: 260 });
    settingsSlide.value =
      screen.name === 'settings' ? withSpring(0, SPRING) : withTiming(width, { duration: 260 });
  }, [ready, screen, width]);

  const updateSettings = (s: AllSettings) => {
    setSettings(s);
    saveSettings(s);
  };

  const goHome = () => {
    setHomeRefresh((k) => k + 1);
    setScreen({ name: 'home' });
  };

  const openPlatform = (id: string) => {
    setPagerId(id);
    setScreen({ name: 'platform', id });
  };

  const rememberUrl = (platformId: string, url: string) => {
    lastUrls.current[platformId] = url;
    saveLastUrl(platformId, url);
  };

  // Home drifts left and dims a little as something slides over it (like iOS).
  const homeStyle = useAnimatedStyle(() => {
    const covered = 1 - Math.min(pagerSlide.value, settingsSlide.value) / width;
    return { transform: [{ translateX: interpolate(covered, [0, 1], [0, -width * 0.25]) }] };
  });
  const dimStyle = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - Math.min(pagerSlide.value, settingsSlide.value) / width),
  }));
  const pagerStyle = useAnimatedStyle(() => ({ transform: [{ translateX: pagerSlide.value }] }));
  const settingsStyle = useAnimatedStyle(() => ({ transform: [{ translateX: settingsSlide.value }] }));

  // Settings: swipe right anywhere to go back.
  const settingsBack = Gesture.Pan()
    .activeOffsetX(15)
    .failOffsetX(-10)
    .failOffsetY([-14, 14])
    .onUpdate((e) => {
      settingsSlide.value = Math.max(0, e.translationX);
    })
    .onEnd((e) => {
      if (e.translationX > width * 0.3 || e.velocityX > 600) {
        settingsSlide.value = withTiming(width, { duration: 220 });
        scheduleOnRN(goHome);
      } else {
        settingsSlide.value = withSpring(0, SPRING);
      }
    });

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        {ready && (
          <View style={styles.root}>
            <Animated.View style={[StyleSheet.absoluteFill, homeStyle]}>
              <HomeScreen
                refresh={homeRefresh}
                settings={settings}
                onOpen={openPlatform}
                onSettings={() => setScreen({ name: 'settings' })}
              />
              <Animated.View pointerEvents="none" style={[styles.dim, dimStyle]} />
            </Animated.View>

            <GestureDetector gesture={settingsBack}>
              <Animated.View style={[StyleSheet.absoluteFill, styles.layer, settingsStyle]}>
                <SettingsScreen
                  active={screen.name === 'settings'}
                  settings={settings}
                  onChange={updateSettings}
                  onClose={goHome}
                />
              </Animated.View>
            </GestureDetector>

            {pagerId && (
              <Animated.View style={[StyleSheet.absoluteFill, styles.layer, pagerStyle]}>
                <AppPager
                  platformId={pagerId}
                  visible={screen.name === 'platform'}
                  slide={pagerSlide}
                  settings={settings}
                  startUrlFor={(id) => lastUrls.current[id] ?? findPlatform(id)!.url}
                  onUrlChange={rememberUrl}
                  onSwitch={openPlatform}
                  onClose={goHome}
                />
              </Animated.View>
            )}
          </View>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: '#000' },
  // A soft shadow on the left edge of a sliding screen, so it reads as a card over Home.
  layer: {
    backgroundColor: theme.bg,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: -4, height: 0 },
    elevation: 12,
  },
});
