import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/features/session';
import { Button, Card, Divider, Header, Screen, Text } from '@/shared/ui';
import { DEV_STATES, useDevState } from '@/shared/lib/devState';
import { shortAddress } from '@/shared/lib/format';
import { color, radius, space } from '@/shared/theme';
import { useNotificationPermission } from '../useNotificationPermission';

const THRESHOLDS = [100, 1000, 10000] as const;
const QUICK = [25, 50, 100, 250] as const;
const permissionCopy = {
  granted: 'On',
  denied: 'Blocked in system settings',
  undetermined: 'Off',
  unsupported: 'Not available on web',
  unknown: '…',
} as const;

export function SettingsScreen() {
  const { walletAddress, minAlertUsd, setMinAlertUsd, quickBuyUsd, setQuickBuyUsd, setWallet, reset } = useSession();
  const notif = useNotificationPermission();
  const dev = useDevState();
  const qc = useQueryClient();

  return (
    <Screen>
      <Card>
        <Text variant="label" tone="muted">
          WALLET
        </Text>
        <Text variant="bodyStrong">{walletAddress ? shortAddress(walletAddress) : 'Not connected'}</Text>
        {walletAddress ? (
          <Button label="Disconnect" variant="secondary" onPress={() => setWallet(null)} />
        ) : (
          <Button label="Connect wallet" onPress={() => router.push('/connect')} />
        )}
      </Card>

      <Card>
        <Text variant="label" tone="muted">
          ALERTS
        </Text>
        <View style={styles.line}>
          <Text>Push notifications</Text>
          <Text tone="secondary">{permissionCopy[notif.state]}</Text>
        </View>
        {notif.state === 'undetermined' || notif.state === 'denied' ? (
          <Button label={notif.state === 'denied' ? 'Open settings' : 'Turn on'} onPress={notif.request} />
        ) : null}
        <Divider />
        <Text tone="secondary">Only alert me for trades over</Text>
        <View style={styles.seg} accessibilityRole="radiogroup">
          {THRESHOLDS.map((v) => {
            const on = v === minAlertUsd;
            return (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => setMinAlertUsd(v)}
                style={[styles.segItem, on && styles.segOn]}
              >
                <Text variant="numberSm" tone={on ? 'inverse' : 'secondary'}>
                  ${v.toLocaleString('en-US')}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card>
        <Text variant="label" tone="muted">
          QUICK BUY
        </Text>
        <Text tone="secondary">Amount for the ⚡ button</Text>
        <View style={styles.seg} accessibilityRole="radiogroup">
          {QUICK.map((v) => {
            const on = v === quickBuyUsd;
            return (
              <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setQuickBuyUsd(v)} style={[styles.segItem, on && styles.segOn]}>
                <Text variant="numberSm" tone={on ? 'inverse' : 'secondary'}>
                  ${v}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {__DEV__ ? (
        <Card>
          <Text variant="label" tone="muted">
            DEV · PREVIEW STATES
          </Text>
          <View style={styles.wrap}>
            {DEV_STATES.map((s) => (
              <Pressable
                key={s}
                onPress={() => {
                  dev.set(s);
                  qc.resetQueries();
                }}
                style={[styles.chip, dev.state === s && styles.segOn]}
                accessibilityRole="radio"
                accessibilityState={{ checked: dev.state === s }}
              >
                <Text variant="caption" tone={dev.state === s ? 'inverse' : 'secondary'}>
                  {s}
                </Text>
              </Pressable>
            ))}
          </View>
          <Button label="Open a broken link (404)" variant="ghost" onPress={() => router.push('/this-page-does-not-exist' as never)} />
          <Button
            label="Reset onboarding"
            variant="ghost"
            onPress={() => {
              reset();
              router.replace('/');
            }}
          />
        </Card>
      ) : null}

      <Text variant="caption" tone="muted" align="center">
        Mirra 0.1.0 · Market data by CoinGecko
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  seg: { flexDirection: 'row', backgroundColor: color.bg.raised, borderRadius: radius.pill, padding: 4 },
  segItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  segOn: { backgroundColor: color.bg.inverse },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  chip: { paddingHorizontal: space[3], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.bg.raised },
});
