import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PLATFORMS } from './platforms';
import { AllSettings } from './storage';
import { radius, theme } from './theme';
import { IconButton, Ionicons, PlatformIcon } from './ui';

type Props = {
  active: boolean; // on screen (it stays mounted off to the side otherwise)
  settings: AllSettings;
  onChange: (s: AllSettings) => void;
  onClose: () => void;
};

export function SettingsScreen({ active, settings, onChange, onClose }: Props) {
  const toggle = (platformId: string, ruleId: string, value: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    onChange({ ...settings, [platformId]: { ...settings[platformId], [ruleId]: value } });
  };

  // Android back button returns home.
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [active, onClose]);

  return (
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label="Back" onPress={onClose} />
        <Text style={styles.headerTitle}>Filters</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.intro}>
          Choose what gets stripped out of each app. Changes apply right away.
        </Text>

        {PLATFORMS.map((p) => {
          const on = p.rules.filter((r) => settings[p.id]?.[r.id] ?? r.defaultOn).length;
          return (
            <View key={p.id} style={styles.section}>
              <View style={styles.sectionHeader}>
                <PlatformIcon platform={p} size={34} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>{p.name}</Text>
                  <Text style={styles.sectionSub}>
                    {on} of {p.rules.length} on
                  </Text>
                </View>
              </View>

              {p.note && (
                <View style={styles.note}>
                  <Ionicons name="information-circle-outline" size={16} color={theme.muted} />
                  <Text style={styles.noteText}>{p.note}</Text>
                </View>
              )}

              {p.rules.map((r) => {
                const value = settings[p.id]?.[r.id] ?? r.defaultOn;
                return (
                  // The whole row is tappable, not just the little switch.
                  <Pressable
                    key={r.id}
                    onPress={() => toggle(p.id, r.id, !value)}
                    accessibilityRole="switch"
                    accessibilityState={{ checked: value }}
                    accessibilityLabel={r.label}
                    accessibilityHint={r.hint}
                    style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.cardHigh }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowLabel}>{r.label}</Text>
                      {r.hint && <Text style={styles.rowHint}>{r.hint}</Text>}
                    </View>
                    <Switch
                      value={value}
                      onValueChange={(v) => toggle(p.id, r.id, v)}
                      trackColor={{ true: theme.accent, false: theme.line }}
                      thumbColor="#FFFFFF"
                      ios_backgroundColor={theme.line}
                    />
                  </Pressable>
                );
              })}
            </View>
          );
        })}

        <View style={styles.footer}>
          <Ionicons name="lock-closed-outline" size={13} color={theme.faint} />
          <Text style={styles.footerText}>Everything stays on this phone. Nothing is uploaded.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.bg },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerTitle: { color: theme.text, fontSize: 17, fontWeight: '700' },
  content: { padding: 20, paddingTop: 4, paddingBottom: 40, gap: 16 },
  intro: { color: theme.muted, fontSize: 15, lineHeight: 21, marginBottom: 4 },

  section: { backgroundColor: theme.card, borderRadius: radius.lg, overflow: 'hidden' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  sectionTitle: { color: theme.text, fontSize: 17, fontWeight: '700' },
  sectionSub: { color: theme.muted, fontSize: 13, marginTop: 1 },
  note: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 10,
    borderRadius: radius.sm,
    backgroundColor: theme.cardHigh,
  },
  noteText: { color: theme.muted, fontSize: 13, lineHeight: 18, flex: 1 },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.line,
  },
  rowLabel: { color: theme.text, fontSize: 15, fontWeight: '500' },
  rowHint: { color: theme.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },

  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  footerText: { color: theme.faint, fontSize: 13 },
});
