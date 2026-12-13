import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Wallet } from 'lucide-react-native';
import { color, radius } from '../theme';
import { MirraMark } from './MirraMark';

const TILE = 56;
const DOTS = 4;
const CYCLE = 1400;

// Mirra → wallet: dots travel toward the wallet tile, which answers with a small pulse.
export function WalletHandshake() {
  const reduced = useReducedMotion();
  const t = useSharedValue(0);
  const enter = useSharedValue(0);

  useEffect(() => {
    enter.value = withSpring(1, { damping: 18, stiffness: 180 });
    if (!reduced) t.value = withRepeat(withTiming(1, { duration: CYCLE, easing: Easing.linear }), -1, false);
  }, [enter, reduced, t]);

  const left = useAnimatedStyle(() => ({
    opacity: enter.value,
    transform: [{ translateX: interpolate(enter.value, [0, 1], [14, 0]) }, { scale: interpolate(enter.value, [0, 1], [0.9, 1]) }],
  }));
  const right = useAnimatedStyle(() => {
    // Pulse lands as the last dot arrives.
    const p = interpolate(t.value, [0, 0.62, 0.74, 0.9, 1], [0, 0, 1, 0, 0]);
    return {
      opacity: enter.value,
      transform: [{ translateX: interpolate(enter.value, [0, 1], [-14, 0]) }, { scale: interpolate(enter.value, [0, 1], [0.9, 1]) + p * 0.06 }],
    };
  });

  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.tile, styles.mirra, left]}>
        <MirraMark size={26} fill={color.accent.on} />
      </Animated.View>
      <View style={styles.dots}>
        {Array.from({ length: DOTS }, (_, i) => (
          <Dot key={i} t={t} i={i} still={reduced} />
        ))}
      </View>
      <Animated.View style={[styles.tile, styles.wallet, right]}>
        <Wallet size={24} color={color.text.primary} strokeWidth={1.8} />
      </Animated.View>
    </View>
  );
}

function Dot({ t, i, still }: { t: SharedValue<number>; i: number; still: boolean }) {
  const style = useAnimatedStyle(() => {
    if (still) return { opacity: 0.5 };
    const start = i * 0.14;
    const v = interpolate(t.value, [start, start + 0.12, start + 0.3], [0, 1, 0], 'clamp');
    return { opacity: 0.18 + v * 0.82, transform: [{ scale: 0.8 + v * 0.4 }] };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 },
  tile: { width: TILE, height: TILE, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  mirra: { backgroundColor: color.accent.fill },
  wallet: { backgroundColor: color.bg.raised, borderWidth: 1, borderColor: color.border.hairline },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.text.primary },
});
