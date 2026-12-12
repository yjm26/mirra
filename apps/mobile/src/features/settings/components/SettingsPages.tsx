import { useState } from 'react';
import { DevSettings, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useConnectWallet, useSession } from '@/features/session';
import { DEV_STATES, useDevState } from '@/shared/lib/devState';
import { shortAddress } from '@/shared/lib/format';
import { APPEARANCE_KEY, appearance, color, fontFamily, space, type Appearance, radius } from '@/shared/theme';
import { storage } from '@/shared/lib/storage';
import { Button, Choice, Divider, Field, Header, Screen, Text, toast } from '@/shared/ui';
import { useNotificationPermission } from '../useNotificationPermission';

export function AccountSettings() {
  const { username, setUsername, walletAddress } = useSession();
  const { disconnect } = useConnectWallet();
  const [name, setName] = useState(username ?? '');
  const clean = name.trim().replace(/^@/, '');
  const valid = /^[a-z0-9_]{3,15}$/i.test(clean);
  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Header title="Profile and Account" back />
      <Field title="USERNAME">
        <TextInput value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} placeholder="username" placeholderTextColor={color.text.muted} style={styles.input} accessibilityLabel="Username" />
        <Button
          label="Save"
          disabled={!valid || clean === username}
          onPress={() => {
            setUsername(clean);
            toast.ok('Username saved');
          }}
        />
        {name && !valid ? (
          <Text variant="caption" tone="down">
            3 to 15 letters, numbers or _
          </Text>
        ) : null}
      </Field>
      <Divider />
      <Field title="WALLET">
        <Text variant="bodyStrong">{walletAddress ? shortAddress(walletAddress) : 'Not connected'}</Text>
        {walletAddress ? <Button label="Disconnect" variant="secondary" onPress={disconnect} /> : <Button label="Connect wallet" onPress={() => router.push('/connect')} />}
      </Field>
    </Screen>
  );
}

const permissionCopy = { granted: 'On', denied: 'Blocked in system settings', undetermined: 'Off', unsupported: 'Not available on web', unknown: '…' } as const;

export function NotificationSettings() {
  const { minAlertUsd, setMinAlertUsd } = useSession();
  const notif = useNotificationPermission();
  return (
    <Screen>
      <Header title="Notifications" back />
      <View style={styles.line}>
        <Text>Push notifications</Text>
        <Text tone="secondary">{permissionCopy[notif.state]}</Text>
      </View>
      {notif.state === 'undetermined' || notif.state === 'denied' ? <Button label={notif.state === 'denied' ? 'Open settings' : 'Turn on'} onPress={notif.request} /> : null}
      <Divider />
      <Field title="ALERT ME FOR TRADES OVER">
        <Choice value={minAlertUsd} options={[100, 1000, 10000] as const} label={(v) => `$${v.toLocaleString('en-US')}`} onChange={setMinAlertUsd} />
      </Field>
    </Screen>
  );
}

export function TradingSettings() {
  const { quickBuyUsd, setQuickBuyUsd, slippage, setSlippage } = useSession();
  return (
    <Screen>
      <Header title="Trading" back />
      <Field title="QUICK BUY AMOUNT">
        <Choice value={quickBuyUsd} options={[25, 50, 100, 250] as const} label={(v) => `$${v}`} onChange={setQuickBuyUsd} />
      </Field>
      <Field title="MAX SLIPPAGE">
        <Choice value={slippage} options={[0.005, 0.01, 0.03] as const} label={(v) => `${v * 100}%`} onChange={setSlippage} />
      </Field>
    </Screen>
  );
}

const LABEL: Record<Appearance, string> = { system: 'System', light: 'Light', dark: 'Dark' };

export function AppearanceSettings() {
  const [picked, setPicked] = useState<Appearance>(appearance);
  const pending = picked !== appearance;
  return (
    <Screen>
      <Header title="Appearance" back />
      <Field title="THEME">
        <Choice
          value={picked}
          options={['light', 'dark', 'system'] as const}
          label={(v) => LABEL[v]}
          onChange={(v) => {
            storage.setItem(APPEARANCE_KEY, v);
            setPicked(v);
            if (v === appearance) return;
            if (Platform.OS === 'web') globalThis.location?.reload();
            else if (__DEV__) DevSettings.reload();
          }}
        />
      </Field>
      {pending ? (
        <Text variant="caption" tone="muted">
          Reopen Mirra to apply.
        </Text>
      ) : null}
    </Screen>
  );
}

const LEGAL = [
  ['Not financial advice', 'Public on-chain data only.'],
  ['Your keys', 'You sign in your wallet. We never hold funds or keys.'],
  ['Data', 'Market data: CoinGecko. Wallet history: Helius.'],
  ['xStocks', 'Not for US persons.'],
  ['What we store', 'Your push token and the wallets you track.'],
] as const;

export function LegalSettings() {
  return (
    <Screen>
      <Header title="Legal and Privacy" back />
      {LEGAL.map(([t, b]) => (
        <View key={t} style={{ gap: space[1] }}>
          <Text variant="bodyStrong">{t}</Text>
          <Text tone="secondary">{b}</Text>
        </View>
      ))}
    </Screen>
  );
}

export function DeveloperSettings() {
  const dev = useDevState();
  const qc = useQueryClient();
  const reset = useSession((s) => s.reset);
  return (
    <Screen>
      <Header title="Developer" back />
      <Field title="PREVIEW STATES">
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
              <Text variant="caption" style={{ color: dev.state === s ? color.accent.on : color.text.secondary }}>
                {s}
              </Text>
            </Pressable>
          ))}
        </View>
      </Field>
      <Button label="Open a broken link (404)" variant="ghost" onPress={() => router.push('/this-page-does-not-exist' as never)} />
      <Button
        label="Reset onboarding"
        variant="ghost"
        onPress={() => {
          reset();
          router.replace('/');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  segOn: { backgroundColor: color.accent.fill, borderRadius: radius.sm },
  chip: { paddingHorizontal: space[3], paddingVertical: space[2], backgroundColor: color.bg.raised, borderRadius: radius.pill },
  input: { minHeight: 48, paddingHorizontal: space[3], backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline, color: color.text.primary, fontFamily: fontFamily.regular, fontSize: 16, borderRadius: radius.md },
});
