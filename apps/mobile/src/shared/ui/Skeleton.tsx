import { useEffect } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { color, radius, space } from '../theme';

export function Skeleton({ width = '100%', height = 14, round = false, inverse = false }: { width?: DimensionValue; height?: number; round?: boolean; inverse?: boolean }) {
  const reduced = useReducedMotion();
  const o = useSharedValue(0.55);
  useEffect(() => {
    if (!reduced) o.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [reduced, o]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <Animated.View
      style={[{ width, height, borderRadius: round ? height / 2 : radius.sm, backgroundColor: inverse ? color.onInverse.raised : color.bg.raised }, anim]}
    />
  );
}

// Placeholder shaped like the alert / list card.
export function CardSkeleton() {
  return (
    <View style={styles.card} accessibilityLabel="Loading" accessibilityRole="progressbar">
      <View style={styles.row}>
        <Skeleton width={36} height={36} round />
        <View style={{ flex: 1, gap: space[2] }}>
          <Skeleton width="45%" />
          <Skeleton width="70%" height={18} />
        </View>
      </View>
      <Skeleton width="60%" height={12} />
    </View>
  );
}

export function ListSkeleton({ count = 4 }: { count?: number }) {
  return (
    <View style={{ gap: space[3] }}>
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.bg.surface, borderRadius: radius.xl, padding: space[4], gap: space[3] },
  row: { flexDirection: 'row', gap: space[3], alignItems: 'center' },
});
