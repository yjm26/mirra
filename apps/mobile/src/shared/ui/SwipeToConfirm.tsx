import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import * as Haptics from 'expo-haptics';
import { ArrowRight } from 'lucide-react-native';
import { color, radius } from '../theme';
import { Text } from './Text';

const H = 60;
const PAD = 4;
const KNOB = H - PAD * 2;
const COMMIT = 0.82;

type Props = { label: string; onConfirm: () => void; disabled?: boolean };

// Drag the knob to the end to confirm. Screen readers get a plain button action.
export function SwipeToConfirm({ label, onConfirm, disabled }: Props) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const max = Math.max(0, w - KNOB - PAD * 2);
  const x = useSharedValue(0);
  const armed = useSharedValue(0);
  const locked = useSharedValue(0);
  const nudge = useSharedValue(0);

  // Idle hint: the arrow leans toward the end now and then.
  useEffect(() => {
    if (reduced || disabled) return;
    nudge.value = withRepeat(
      withSequence(withDelay(1600, withTiming(1, { duration: 220, easing: Easing.out(Easing.quad) })), withSpring(0, { damping: 9, stiffness: 180 })),
      -1,
      false,
    );
  }, [disabled, nudge, reduced]);

  const tick = () => Haptics.selectionAsync().catch(() => {});
  const fire = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    onConfirm();
  };

  const pan = usePanGesture({
    enabled: !disabled && max > 0,
    activeOffsetX: [-6, 6],
    failOffsetY: [-16, 16],
    onUpdate: (e) => {
      if (locked.value) return;
      x.value = Math.min(max, Math.max(0, e.translationX));
      const over = x.value >= max * COMMIT ? 1 : 0;
      if (over !== armed.value) {
        armed.value = over;
        scheduleOnRN(tick);
      }
    },
    onDeactivate: (e) => {
      if (locked.value) return;
      // A quick flick counts too: judge where the knob was heading, not where it stopped.
      const heading = x.value + e.velocityX * 0.12;
      if (heading >= max * COMMIT) {
        locked.value = 1;
        x.value = withSpring(max, { damping: 30, stiffness: 420, velocity: e.velocityX, overshootClamping: true }, (done) => {
          if (done) scheduleOnRN(fire);
        });
      } else {
        armed.value = 0;
        x.value = withSpring(0, { damping: 16, stiffness: 200, velocity: e.velocityX });
      }
    },
  });

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value + nudge.value * 6 * interpolate(x.value, [0, 12], [1, 0], 'clamp') }] }));
  const fill = useAnimatedStyle(() => ({ width: x.value + KNOB + PAD * 2 }));
  const text = useAnimatedStyle(() => {
    const p = max > 0 ? x.value / max : 0;
    return { opacity: interpolate(p, [0, 0.55], [1, 0], 'clamp'), transform: [{ translateX: interpolate(p, [0, 1], [0, 24]) }] };
  });

  return (
    <GestureDetector gesture={pan}>
      <View
        style={[styles.track, disabled && styles.off]}
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint="Swipe right to confirm"
        accessibilityState={{ disabled: !!disabled }}
        accessibilityActions={[{ name: 'activate' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'activate' && !disabled) onConfirm();
        }}
      >
        <Animated.View style={[styles.fill, fill]} />
        <Animated.View style={[styles.labelBox, text]} pointerEvents="none">
          <Text variant="bodyStrong" tone="secondary">
            {label}
          </Text>
        </Animated.View>
        <Animated.View style={[styles.knob, knob]}>
          <ArrowRight size={22} color={color.accent.on} strokeWidth={2.2} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: { height: H, borderRadius: radius.pill, backgroundColor: color.bg.base, justifyContent: 'center', overflow: 'hidden' },
  off: { opacity: 0.45 },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radius.pill, backgroundColor: color.accent.soft },
  labelBox: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingLeft: KNOB },
  knob: {
    position: 'absolute',
    left: PAD,
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: color.accent.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
