import { useEffect } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Check } from 'lucide-react-native';
import { cancelWalletPrompt } from '@/features/session/walletPrompt';
import { color, motion, space } from '@/shared/theme';
import { Button, Tappable, Text } from '@/shared/ui';
import { StatusRing, usePop } from '@/shared/ui/StatusRing';
import { WalletHandshake } from '@/shared/ui/WalletHandshake';

export type TradePhase = 'route' | 'wallet' | 'landing';
export type TradeResult = { title: string; amount: string; sub: string; signature: string | null };

const STEPS: { key: TradePhase; label: string }[] = [
  { key: 'route', label: 'Best route from Jupiter' },
  { key: 'wallet', label: 'Approve in your wallet' },
  { key: 'landing', label: 'Send to Solana' },
];

// Live steps while the trade runs, then the check and what you got.
export function TradeProgress({ phase, result, onDone }: { phase: TradePhase; result: TradeResult | null; onDone: () => void }) {
  const pop = usePop(!!result);
  const now = STEPS.findIndex((s) => s.key === phase);

  useEffect(() => {
    if (!result) return;
    const t = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}), 380);
    return () => clearTimeout(t);
  }, [result]);

  return (
    <View style={{ gap: space[6] }}>
      <Animated.View style={[styles.visual, pop]}>
        {phase === 'wallet' && !result ? (
          <Animated.View key="wallet" entering={FadeIn.duration(220)} exiting={FadeOut.duration(140)} style={styles.center}>
            <WalletHandshake />
          </Animated.View>
        ) : (
          <Animated.View key="ring" entering={FadeIn.duration(220)} exiting={FadeOut.duration(140)} style={styles.center}>
            <StatusRing done={!!result} />
          </Animated.View>
        )}
      </Animated.View>

      {result ? (
        <View style={{ gap: space[5] }} accessibilityLiveRegion="polite">
          <View style={{ gap: space[1], alignItems: 'center' }}>
            <Animated.View entering={motion.enterUp(0).delay(420)}>
              <Text variant="caption" tone="muted" align="center">
                {result.title}
              </Text>
            </Animated.View>
            <Animated.View entering={motion.enterUp(1).delay(440)} style={{ alignSelf: 'stretch' }}>
              <Text variant="display" align="center" numberOfLines={1} adjustsFontSizeToFit>
                {result.amount}
              </Text>
            </Animated.View>
            <Animated.View entering={motion.enterUp(2).delay(460)}>
              <Text variant="body" tone="secondary" align="center">
                {result.sub}
              </Text>
            </Animated.View>
          </View>
          <Animated.View entering={motion.enterUp(3).delay(480)} style={{ gap: space[3] }}>
            <Button label="Done" full style={{ minHeight: 52 }} onPress={onDone} />
            {result.signature ? (
              <Tappable style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(`https://solscan.io/tx/${result.signature}`)}>
                <Text variant="caption" tone="secondary">
                  View on Solscan
                </Text>
              </Tappable>
            ) : null}
          </Animated.View>
        </View>
      ) : (
        <View style={{ gap: space[4] }}>
          <View style={styles.steps} accessibilityLiveRegion="polite">
            {STEPS.map((s, i) => (
              <View key={s.key} style={styles.step}>
                <StepDot state={i < now ? 'done' : i === now ? 'active' : 'pending'} />
                <Text variant={i === now ? 'bodyStrong' : 'body'} tone={i === now ? 'primary' : i < now ? 'secondary' : 'muted'}>
                  {s.label}
                </Text>
              </View>
            ))}
          </View>
          {phase === 'wallet' ? (
            <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)}>
              <Tappable style={styles.link} accessibilityRole="button" onPress={cancelWalletPrompt}>
                <Text variant="caption" tone="muted">
                  Cancel
                </Text>
              </Tappable>
            </Animated.View>
          ) : null}
        </View>
      )}
    </View>
  );
}

function StepDot({ state }: { state: 'pending' | 'active' | 'done' }) {
  const rot = useSharedValue(0);
  useEffect(() => {
    if (state !== 'active') return;
    rot.value = 0;
    rot.value = withRepeat(withTiming(360, { duration: 800, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(rot);
  }, [rot, state]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));

  if (state === 'done')
    return (
      <Animated.View entering={ZoomIn.springify().damping(14).stiffness(240)} style={[styles.dot, styles.dotDone]}>
        <Check size={12} color={color.accent.on} strokeWidth={3} />
      </Animated.View>
    );
  if (state === 'active') return <Animated.View style={[styles.dot, styles.dotActive, spin]} />;
  return <View style={[styles.dot, styles.dotPending]} />;
}

const styles = StyleSheet.create({
  visual: { height: 88, alignItems: 'center', justifyContent: 'center' },
  center: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  steps: { gap: space[4], paddingHorizontal: space[2] },
  step: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  dot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  dotPending: { borderWidth: 1.5, borderColor: color.border.strong },
  dotActive: { borderWidth: 2, borderColor: color.border.strong, borderTopColor: color.text.primary },
  dotDone: { backgroundColor: color.accent.fill },
  link: { alignSelf: 'center', paddingVertical: space[2], paddingHorizontal: space[4] },
});
