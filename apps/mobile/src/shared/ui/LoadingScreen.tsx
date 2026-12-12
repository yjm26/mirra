import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { color } from '../theme';
import { MirraMark } from './MirraMark';

// Shown while fonts and saved state load; matches the native splash so the hand-off is invisible.
export function LoadingScreen() {
  const reduced = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (!reduced) o.value = withRepeat(withTiming(0.55, { duration: 900 }), -1, true);
  }, [reduced, o]);
  const anim = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel="Loading Mirra">
      <Animated.View style={anim}>
        <MirraMark size={72} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: color.bg.base, alignItems: 'center', justifyContent: 'center' },
});
