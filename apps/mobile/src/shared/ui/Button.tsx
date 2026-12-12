import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { color, fontFamily, hitSlop, radius, space } from '../theme';
import { Text } from './Text';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

type Props = Omit<PressableProps, 'children'> & {
  label: string;
  variant?: Variant;
  loading?: boolean;
  icon?: React.ReactNode;
  full?: boolean;
  size?: 'md' | 'sm';
};

const APressable = Animated.createAnimatedComponent(Pressable);
// Critically damped, quick: shrinks on touch-down, settles back on release.
const PRESS = { damping: 30, stiffness: 600, mass: 1 };

export function Button({ label, variant = 'primary', loading, icon, full, size = 'md', disabled, onPress, style, ...rest }: Props) {
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const isDisabled = disabled || loading;
  const v = variants[variant];

  return (
    <APressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      hitSlop={hitSlop}
      disabled={isDisabled}
      onPressIn={() => (scale.value = withSpring(0.96, PRESS))}
      onPressOut={() => (scale.value = withSpring(1, PRESS))}
      onPress={(e) => {
        Haptics.selectionAsync().catch(() => {});
        onPress?.(e);
      }}
      style={[styles.base, size === 'sm' && styles.sm, v.box, full && styles.full, isDisabled && (variant === 'primary' ? styles.disabledPrimary : styles.disabled), anim, style as object]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={v.text} />
      ) : (
        <View style={styles.row}>
          {icon}
          <Text variant={size === 'sm' ? 'caption' : 'bodyStrong'} style={{ color: isDisabled && variant === 'primary' ? color.text.disabled : v.text, fontFamily: size === 'sm' ? fontFamily.medium : undefined }}>
            {label}
          </Text>
        </View>
      )}
    </APressable>
  );
}

const variants: Record<Variant, { box: object; text: string }> = {
  primary: { box: { backgroundColor: color.accent.fill }, text: color.accent.on },
  secondary: { box: { borderWidth: 1, borderColor: color.border.strong }, text: color.text.primary },
  ghost: { box: {}, text: color.text.secondary },
  danger: { box: { borderWidth: 1, borderColor: color.pnl.down }, text: color.pnl.down },
};

const styles = StyleSheet.create({
  base: { minHeight: 50, paddingHorizontal: space[5], borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  sm: { minHeight: 32, paddingHorizontal: space[3] },
  full: { alignSelf: 'stretch' },
  disabled: { opacity: 0.45 },
  disabledPrimary: { backgroundColor: color.bg.raised },
});
