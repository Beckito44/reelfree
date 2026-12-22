import { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PLATFORMS } from './platforms';
import { AllSettings, formatTime, loadBlockedCount, loadTodayTime } from './storage';
import { radius, theme } from './theme';
import { IconButton, Ionicons, PlatformIcon, tap } from './ui';

type Props = {
  refresh: number; // changes when you come back Home, to reload today's numbers
  settings: AllSettings;
  onOpen: (platformId: string) => void;
  onSettings: () => void;
};

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Up late';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function HomeScreen({ refresh: refreshToken, settings, onOpen, onSettings }: Props) {
  const [time, setTime] = useState<Record<string, number>>({});
  const [blocked, setBlocked] = useState(0);

  const refresh = useCallback(async () => {
    const [t, b] = await Promise.all([loadTodayTime(), loadBlockedCount()]);
    setTime(t);
    setBlocked(b);
  }, []);

  // Refresh on open and whenever the app comes back to the foreground (e.g. a new day).
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh, refreshToken]);

  const total = Object.values(time).reduce((a, b) => a + b, 0);
  const used = PLATFORMS.filter((p) => (time[p.id] ?? 0) > 0);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{greeting()}</Text>
            <Text style={styles.logo}>ReelFree</Text>
          </View>
          <IconButton icon="settings-outline" label="Settings" onPress={onSettings} />
        </View>

        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <Ionicons name="time-outline" size={16} color={theme.muted} />
            <Text style={styles.heroLabel}>Time on social today</Text>
          </View>
          <Text style={styles.heroNum}>{formatTime(total)}</Text>

          {/* Each app's share of today's time, in its brand color. */}
          <View style={styles.bar}>
            {used.map((p) => (
              <View key={p.id} style={{ flex: time[p.id], backgroundColor: p.color }} />
            ))}
          </View>

          <View style={styles.heroDivider} />
          <View style={styles.heroTop}>
            <Ionicons name="shield-checkmark" size={16} color={theme.accent} />
            <Text style={styles.blockedText}>
              <Text style={styles.blockedNum}>{blocked}</Text>
              {blocked === 1 ? ' scroll blocked today' : ' scrolls blocked today'}
            </Text>
          </View>
        </View>

        <Text style={styles.section}>Your apps</Text>

        {PLATFORMS.map((p) => {
          const on = p.rules.filter((r) => settings[p.id]?.[r.id] ?? r.defaultOn).length;
          const seconds = time[p.id] ?? 0;
          return (
            <Pressable
              key={p.id}
              onPress={() => {
                tap();
                onOpen(p.id);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Open ${p.name}`}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <PlatformIcon platform={p} />
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{p.name}</Text>
                <Text style={styles.cardSub} numberOfLines={1}>
                  {on} of {p.rules.length} filters on
                </Text>
              </View>
              <Text style={[styles.cardTime, seconds > 0 && styles.cardTimeUsed]}>
                {seconds > 0 ? formatTime(seconds) : '—'}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={theme.faint} />
            </Pressable>
          );
        })}

        <View style={styles.footer}>
          <Ionicons name="lock-closed-outline" size={13} color={theme.faint} />
          <Text style={styles.footerText}>Reels, Shorts and Spotlight are stripped out. DMs stay.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  content: { padding: 20, paddingBottom: 40, gap: 10 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  greeting: { color: theme.muted, fontSize: 15, fontWeight: '500' },
  logo: { color: theme.text, fontSize: 34, fontWeight: '800', letterSpacing: -1 },

  hero: {
    backgroundColor: theme.card,
    borderRadius: radius.lg,
    padding: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.line,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroLabel: { color: theme.muted, fontSize: 14, fontWeight: '600' },
  heroNum: {
    color: theme.text,
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1.5,
    marginTop: 4,
    fontVariant: ['tabular-nums'],
  },
  bar: {
    flexDirection: 'row',
    height: 8,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: theme.cardHigh,
    gap: 2,
    marginTop: 12,
  },
  heroDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.line,
    marginVertical: 16,
  },
  blockedText: { color: theme.muted, fontSize: 14, fontWeight: '500' },
  blockedNum: { color: theme.accent, fontWeight: '800' },

  section: {
    color: theme.muted,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 14,
    marginBottom: 2,
    marginLeft: 4,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: theme.card,
    borderRadius: radius.lg,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 12,
  },
  pressed: { opacity: 0.7, transform: [{ scale: 0.985 }] },
  cardBody: { flex: 1 },
  cardTitle: { color: theme.text, fontSize: 17, fontWeight: '700' },
  cardSub: { color: theme.muted, fontSize: 13, marginTop: 2 },
  cardTime: { color: theme.faint, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  cardTimeUsed: { color: theme.text },

  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 18,
  },
  footerText: { color: theme.faint, fontSize: 13 },
});
