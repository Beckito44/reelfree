import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, PanGesture } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { buildInjectedScript } from './injected';
import { Platform, PLATFORMS } from './platforms';
import { addBlocked, addTime, RuleSettings } from './storage';
import { radius, theme } from './theme';
import { IconButton, Ionicons, PlatformIcon, tap } from './ui';

type Props = {
  platform: Platform;
  settings: RuleSettings;
  startUrl: string; // where to open; the last page you were on, or the platform's home
  onUrlChange: (url: string) => void;
  onClose: () => void;
  active: boolean; // the page you're looking at (others stay loaded in the background)
  swipe: PanGesture; // swiping the top bar switches apps
};

const PAUSE_MEDIA = `document.querySelectorAll('video, audio').forEach(function (m) { try { m.pause(); } catch (e) {} }); true;`;

// "m.youtube.com" -> "youtube.com", so we only remember pages on the platform's own site.
const siteOf = (url: string) => {
  const host = url.match(/^https?:\/\/([^/?#:]+)/i)?.[1]?.toLowerCase() ?? '';
  return host.split('.').slice(-2).join('.');
};

export function PlatformScreen({ platform, settings, startUrl, onUrlChange, onClose, active, swipe }: Props) {
  const webRef = useRef<WebView>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [failed, setFailed] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const progressOpacity = useRef(new Animated.Value(1)).current;
  const toast = useRef(new Animated.Value(0)).current;

  // Fixed for the life of this screen, so saving the URL never triggers a reload.
  const [source] = useState(() => ({ uri: startUrl }));
  const script = useMemo(() => buildInjectedScript(platform, settings), [platform, settings]);

  // Count time while this page is showing and the phone is unlocked with the app in front.
  useEffect(() => {
    if (!active) return;
    let foreground = AppState.currentState === 'active';
    let pending = 0;
    const sub = AppState.addEventListener('change', (s) => (foreground = s === 'active'));
    const tick = setInterval(() => {
      if (!foreground) return;
      pending += 1;
      if (pending >= 5) {
        addTime(platform.id, pending);
        pending = 0;
      }
    }, 1000);
    return () => {
      clearInterval(tick);
      sub.remove();
      if (pending) addTime(platform.id, pending);
    };
  }, [platform.id, active]);

  // Leaving this page (swiping away or closing): stop any video so it doesn't keep playing.
  useEffect(() => {
    if (!active) webRef.current?.injectJavaScript(PAUSE_MEDIA);
  }, [active]);

  // Android back button: go back in the site first, then leave.
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (canGoBack) webRef.current?.goBack();
      else onClose();
      return true;
    });
    return () => sub.remove();
  }, [active, canGoBack, onClose]);

  const showBlockedToast = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    toast.stopAnimation();
    Animated.sequence([
      Animated.spring(toast, { toValue: 1, useNativeDriver: true, friction: 7 }),
      Animated.delay(1600),
      Animated.timing(toast, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  };

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'blocked') {
        addBlocked();
        showBlockedToast();
      } else if (msg.type === 'url' && typeof msg.url === 'string') {
        if (siteOf(msg.url) === siteOf(platform.url)) onUrlChange(msg.url);
      }
    } catch {}
  };

  const onProgress = (p: number) => {
    Animated.timing(progress, { toValue: p, duration: 150, useNativeDriver: false }).start();
    Animated.timing(progressOpacity, {
      toValue: p >= 1 ? 0 : 1,
      duration: p >= 1 ? 400 : 0,
      delay: p >= 1 ? 150 : 0,
      useNativeDriver: false,
    }).start();
  };

  const goSiteHome = () => {
    setFailed(false);
    webRef.current?.injectJavaScript(`location.href = ${JSON.stringify(platform.url)}; true;`);
  };

  const retry = () => {
    tap();
    setFailed(false);
    webRef.current?.reload();
  };

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      <GestureDetector gesture={swipe}>
        <View style={styles.bar}>
          <IconButton icon="close" label="Close and go back to ReelFree" onPress={onClose} />
          <View style={styles.titleWrap}>
            <PlatformIcon platform={platform} size={30} />
            <View style={styles.titleText}>
              <Text style={styles.title} numberOfLines={1}>
                {platform.name}
              </Text>
              {/* Which app you're on, out of all of them. Swipe the bar to move between them. */}
              <View style={styles.dots}>
                {PLATFORMS.map((p) => (
                  <View
                    key={p.id}
                    style={[styles.dot, p.id === platform.id && { width: 14, backgroundColor: platform.color }]}
                  />
                ))}
              </View>
            </View>
          </View>
          <View style={styles.barRight}>
            <IconButton
              icon="arrow-back"
              label="Back"
              onPress={() => webRef.current?.goBack()}
              disabled={!canGoBack}
              size={18}
            />
            <IconButton icon="home-outline" label={`${platform.name} home`} onPress={goSiteHome} size={18} />
            <IconButton icon="refresh" label="Reload" onPress={() => webRef.current?.reload()} size={18} />
          </View>
          <Animated.View
            style={[
              styles.progress,
              {
                opacity: progressOpacity,
                backgroundColor: platform.color,
                width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              },
            ]}
          />
        </View>
      </GestureDetector>

      <View style={styles.body}>
        <WebView
          ref={webRef}
          source={source}
          userAgent={platform.userAgent}
          injectedJavaScriptBeforeContentLoaded={script}
          injectedJavaScript={script}
          onMessage={onMessage}
          onLoadStart={() => onProgress(0.1)}
          onLoadProgress={(e) => onProgress(e.nativeEvent.progress)}
          onLoadEnd={() => onProgress(1)}
          onError={() => setFailed(true)}
          onNavigationStateChange={(n) => setCanGoBack(n.canGoBack)}
          // Stop "Open in app" links from jumping to the real Instagram/YouTube app.
          onShouldStartLoadWithRequest={(req) => req.url.startsWith('http') || req.url.startsWith('about:')}
          setSupportMultipleWindows={false}
          allowsBackForwardNavigationGestures
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          sharedCookiesEnabled
          pullToRefreshEnabled
          style={styles.web}
        />

        {failed && (
          <View style={styles.error}>
            <View style={styles.errorIcon}>
              <Ionicons name="cloud-offline-outline" size={34} color={theme.muted} />
            </View>
            <Text style={styles.errorTitle}>Couldn't load {platform.name}</Text>
            <Text style={styles.errorText}>Check your internet connection and try again.</Text>
            <Pressable
              onPress={retry}
              accessibilityRole="button"
              style={({ pressed }) => [styles.retry, pressed && { opacity: 0.8 }]}
            >
              <Ionicons name="refresh" size={18} color={theme.bg} />
              <Text style={styles.retryText}>Try again</Text>
            </Pressable>
          </View>
        )}

        <Animated.View
          pointerEvents="none"
          style={[
            styles.toast,
            {
              opacity: toast,
              transform: [{ translateY: toast.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }],
            },
          ]}
        >
          <Ionicons name="shield-checkmark" size={18} color={theme.accent} />
          <Text style={styles.toastText}>Blocked. Back to what you came for.</Text>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  bar: {
    height: 56,
    paddingHorizontal: 12,
    backgroundColor: theme.bg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.line,
  },
  titleWrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  titleText: { flexShrink: 1, gap: 4 },
  title: { color: theme.text, fontSize: 16, fontWeight: '700' },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: theme.line },
  barRight: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  progress: { position: 'absolute', left: 0, bottom: -1, height: 2 },
  body: { flex: 1 },
  web: { flex: 1, backgroundColor: theme.bg },

  error: {
    ...StyleSheet.absoluteFill,
    backgroundColor: theme.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  errorTitle: { color: theme.text, fontSize: 19, fontWeight: '700' },
  errorText: { color: theme.muted, fontSize: 15, textAlign: 'center', marginTop: 6 },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.accent,
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: radius.pill,
    marginTop: 22,
  },
  retryText: { color: theme.bg, fontSize: 16, fontWeight: '700' },

  toast: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.cardHigh,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.accent,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  toastText: { color: theme.text, fontWeight: '600', fontSize: 15 },
});
