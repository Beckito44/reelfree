import { Ionicons } from '@react-native-vector-icons/ionicons';
import * as Haptics from 'expo-haptics';
import { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Platform } from './platforms';
import { radius, theme, withAlpha } from './theme';

// Small building blocks shared by every screen.

export type IconName = ComponentProps<typeof Ionicons>['name'];
export { Ionicons };

export const tap = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

type IconButtonProps = {
  icon: IconName;
  onPress: () => void;
  label: string; // read out by VoiceOver / TalkBack
  disabled?: boolean;
  size?: number;
};

// A round, tappable icon (settings gear, close, reload...).
export function IconButton({ icon, onPress, label, disabled, size = 20 }: IconButtonProps) {
  return (
    <Pressable
      onPress={() => {
        tap();
        onPress();
      }}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Ionicons name={icon} size={size} color={theme.text} />
    </Pressable>
  );
}

// The colored rounded square with a platform's logo in it.
export function PlatformIcon({ platform, size = 44 }: { platform: Platform; size?: number }) {
  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.3,
          backgroundColor: withAlpha(platform.color, 0.16),
        },
      ]}
    >
      <Ionicons name={platform.icon} size={size * 0.52} color={platform.color} />
    </View>
  );
}

const styles = StyleSheet.create({
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: theme.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6, transform: [{ scale: 0.94 }] },
  disabled: { opacity: 0.3 },
  tile: { alignItems: 'center', justifyContent: 'center' },
});
