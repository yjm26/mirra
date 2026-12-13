import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming, interpolate } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, motion, radius, space } from '../theme';
import { Toaster } from './Toast';

type Props = { open: boolean; onClose: () => void; children: React.ReactNode; label?: string; tall?: boolean };

// Bottom sheet: slides up, drag down or tap the backdrop to close.
export function Sheet({ open, onClose, children, label = 'Sheet', tall }: Props) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(open);
  const y = useSharedValue(height);

  const finishClose = () => {
    setMounted(false);
    onClose();
  };

  const animateOut = () => {
    y.value = withTiming(height, { duration: motion.duration.base, easing: motion.easeOut }, (done) => {
      if (done) scheduleOnRN(finishClose);
    });
  };

  useEffect(() => {
    if (open) {
      setMounted(true);
      y.value = height;
      y.value = withSpring(0, motion.sheetSpring);
    } else if (mounted) {
      animateOut();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pan = usePanGesture({
    activeOffsetY: 8,
    onUpdate: (e) => {
      y.value = Math.max(0, e.translationY);
    },
    onDeactivate: (e) => {
      if (e.translationY > 120 || e.velocityY > 900) {
        y.value = withTiming(height, { duration: motion.duration.base, easing: motion.easeOut }, (done) => {
          if (done) scheduleOnRN(finishClose);
        });
      } else {
        y.value = withSpring(0, { ...motion.sheetSpring, velocity: e.velocityY });
      }
    },
  });

  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, height * 0.6], [0.6, 0], 'clamp') }));

  if (!mounted) return null;

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={animateOut}>
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View style={[styles.fill, styles.backdrop, backdropStyle]}>
          <Pressable style={styles.fill} onPress={animateOut} accessibilityRole="button" accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          style={[styles.panel, tall ? [styles.tall, { top: insets.top + space[6], paddingBottom: 0 }] : { paddingBottom: insets.bottom + space[4] }, panelStyle]}
          accessibilityViewIsModal
          accessibilityLabel={label}
        >
          <GestureDetector gesture={pan}>
            <View style={styles.grab}>
              <View style={styles.handle} />
            </View>
          </GestureDetector>
          {children}
        </Animated.View>
        <Toaster />
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#000000' },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: color.bg.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: space[6],
  },
  // Tall sheets fill the screen below a small gap and scroll their own content.
  tall: { backgroundColor: color.bg.base, paddingHorizontal: 0, overflow: 'hidden' },
  grab: { alignItems: 'center', paddingTop: space[3], paddingBottom: space[4] },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: color.border.strong },
});
