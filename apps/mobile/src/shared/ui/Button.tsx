import { ActivityIndicator, Pressable, StyleSheet, View, type PressableProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { color, fontFamily, hitSlop, motion, radius, space } from '../theme';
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
      onPressIn={() => (scale.value = withTiming(0.98, { duration: motion.duration.fast }))}
      onPressOut={() => (scale.value = withTiming(1, { duration: motion.duration.fast }))}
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
  primary: { box: { backgroundColor: color.bg.inverse }, text: color.text.inverse },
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
