import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useConnectWallet, useSession } from '@/features/session';
import { Button, MirraMark, Text } from '@/shared/ui';
import { color, motion, space, screenTop } from '@/shared/theme';

const statusCopy = {
  declined: 'Declined. Nothing was shared.',
  no_wallet: 'No Solana wallet app found. Install Seed Vault, Phantom or Solflare.',
  failed: 'Could not reach the wallet. Try again.',
} as const;

export function ConnectScreen() {
  const insets = useSafeAreaInsets();
  const { status, connect } = useConnectWallet();
  const finish = useSession((s) => s.finishOnboarding);
  const onboarded = useSession((s) => s.onboarded);

  const done = () => {
    finish();
    router.replace('/home');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + screenTop, paddingBottom: insets.bottom + space[6] }]}>
      <View style={styles.center}>
        <Animated.View entering={motion.fadeIn}>
          <MirraMark size={88} />
        </Animated.View>
      </View>

      <Animated.View entering={motion.enterUp(1)} style={{ gap: space[3], marginBottom: space[8] }}>
        <Text variant="title">Connect your wallet</Text>
        <Text tone="secondary">
          One signature to sign in. No transaction, no fee. You sign every trade in your wallet.
        </Text>
        {status === 'declined' || status === 'no_wallet' || status === 'failed' ? (
          <Animated.View entering={motion.fadeIn}>
            <Text variant="caption" tone="down">
              {statusCopy[status]}
            </Text>
          </Animated.View>
        ) : null}
      </Animated.View>

      <View style={{ gap: space[3] }}>
        <Button
          label={status === 'connecting' ? 'Opening wallet' : 'Connect wallet'}
          loading={status === 'connecting'}
          full
          onPress={async () => {
            if (!(await connect())) return;
            if (onboarded) router.canGoBack() ? router.back() : router.replace('/home');
            else router.push('/username');
          }}
        />
        <Button label="Look around first" variant="ghost" onPress={done} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.base, paddingHorizontal: space[6] },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
