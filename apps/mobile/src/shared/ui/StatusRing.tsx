import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { color } from '../theme';

const ACircle = Animated.createAnimatedComponent(Circle);
const APath = Animated.createAnimatedComponent(Path);

const SIZE = 76;
const STROKE = 3;
const R = (SIZE - STROKE) / 2;
const C = 2 * Math.PI * R;
const CHECK = 'M25 39 L34 48 L52 29';
const CHECK_LEN = 39;

// Spins while a step runs; on done the arc closes into a ring, fills, and a check draws in.
export function StatusRing({ done }: { done: boolean }) {
  const reduced = useReducedMotion();
  const rot = useSharedValue(0);
  const arc = useSharedValue(0.24);
  const fill = useSharedValue(0);
  const check = useSharedValue(0);

  useEffect(() => {
    if (done) return;
    rot.value = 0;
    rot.value = withRepeat(withTiming(360, { duration: reduced ? 2400 : 900, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(rot);
  }, [done, reduced, rot]);

  useEffect(() => {
    if (!done) return;
    cancelAnimation(rot);
    arc.value = withTiming(1, { duration: 360, easing: Easing.bezier(0.22, 1, 0.36, 1) });
    fill.value = withDelay(300, withSpring(1, { damping: 14, stiffness: 220 }));
    check.value = withDelay(380, withTiming(1, { duration: 300, easing: Easing.bezier(0.65, 0, 0.35, 1) }));
  }, [arc, check, done, fill, rot]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value - 90}deg` }] }));
  const arcProps = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - arc.value) }));
  const fillStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, fill.value * 1.4), transform: [{ scale: 0.55 + fill.value * 0.45 }] }));
  const checkProps = useAnimatedProps(() => ({ strokeDashoffset: CHECK_LEN * (1 - check.value) }));

  return (
    <View style={styles.box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[StyleSheet.absoluteFill, spin]}>
        <Svg width={SIZE} height={SIZE}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={color.border.strong} strokeWidth={STROKE} fill="none" />
          <ACircle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            stroke={color.text.primary}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={`${C} ${C}`}
            fill="none"
            animatedProps={arcProps}
          />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.fill, fillStyle]} />
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <APath
          d={CHECK}
          stroke={color.accent.on}
          strokeWidth={4}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${CHECK_LEN} ${CHECK_LEN}`}
          fill="none"
          animatedProps={checkProps}
        />
      </Svg>
    </View>
  );
}

// One-shot bump for the whole mark when the check lands.
export function usePop(trigger: boolean) {
  const s = useSharedValue(1);
  useEffect(() => {
    if (trigger) s.value = withDelay(380, withSequence(withTiming(1.07, { duration: 140 }), withSpring(1, { damping: 12, stiffness: 260 })));
  }, [s, trigger]);
  return useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE },
  fill: { position: 'absolute', top: 0, left: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: color.accent.fill },
});
