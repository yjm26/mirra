import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, radius, space } from '@/shared/theme';
import { Button, Text } from '@/shared/ui';
import { WalletHandshake } from '@/shared/ui/WalletHandshake';
import { cancelWalletPrompt, useWalletPrompt } from './walletPrompt';

// Shown while the wallet app handles sign-in. Trades show the same art inside the trade sheet.
export function WalletPromptOverlay() {
  const insets = useSafeAreaInsets();
  const show = useWalletPrompt((s) => s.open && s.kind === 'sign-in');
  if (!show) return null;

  return (
    <>
      <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)} style={[StyleSheet.absoluteFill, styles.scrim]} />
      <Animated.View
        entering={FadeInDown.springify().damping(20).stiffness(200).withInitialValues({ opacity: 0, transform: [{ translateY: 48 }] })}
        exiting={FadeOutDown.duration(200)}
        style={[styles.card, { marginBottom: insets.bottom + space[4] }]}
        accessibilityViewIsModal
      >
        <WalletHandshake />
        <View style={{ gap: space[1] }}>
          <Text variant="heading" align="center">
            Continue in your wallet
          </Text>
          <Text variant="caption" tone="muted" align="center">
            Sign in with your Seeker wallet. Free, no transaction.
          </Text>
        </View>
        <Button label="Cancel" variant="secondary" full onPress={cancelWalletPrompt} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: 'rgba(0,0,0,0.55)' },
  card: {
    position: 'absolute',
    left: space[4],
    right: space[4],
    bottom: 0,
    backgroundColor: color.bg.surface,
    borderRadius: radius.xl,
    padding: space[6],
    gap: space[5],
  },
});
