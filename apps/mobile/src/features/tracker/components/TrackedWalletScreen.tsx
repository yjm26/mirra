import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useSession } from '@/features/session';
import { shortAddress } from '@/shared/lib/format';
import { color, fontFamily, space, radius } from '@/shared/theme';
import { Avatar, Button, Choice, Divider, Field, Header, Screen, Text, toast } from '@/shared/ui';
import { copySize, money, rulesSummary } from '../copy';
import { PRESETS, presetOf, useCopyRules, useTracker, useWalletLabel, type CopyRules } from '../store';
import { openWallet } from '@/features/wallet-profile/open';

const usd = (v: number | null) => (v === null ? 'No limit' : money(v));
const pct = (v: number | null) => (v === null ? 'Never' : `${Math.round(v * 100)}%`);

// One tracked wallet: name, alerts, and copy trading rules.
const PRESET_LABEL = { safe: 'Safe', balanced: 'Balanced', degen: 'Degen' } as const;
const PRESET_HINT = {
  safe: '$25 a buy, 10% late guard, TP 2x, SL −20%',
  balanced: '$50 a buy, 25% late guard, TP 3x, SL −30%',
  degen: '$100 a buy, 50% late guard, TP 10x, SL −50%',
} as const;

export function TrackedWalletScreen({ address }: { address: string }) {
  const { followed, followMany, toggleFollow, muted, toggleMute } = useSession();
  const { setLabel, setRules, forget } = useTracker();
  const label = useWalletLabel(address);
  const r = useCopyRules(address);
  const preset = presetOf(r);
  const [name, setName] = useState(label ?? '');
  const tracked = followed.includes(address);
  const set = (patch: Partial<CopyRules>) => {
    if (!tracked) followMany([address]);
    setRules(address, patch);
  };

  return (
    <Screen>
      <Header title={label ?? shortAddress(address)} back />

      <View style={styles.id}>
        <Avatar seed={address} size={48} />
        <View style={{ flex: 1 }}>
          <Text variant="caption" tone="muted">
            {shortAddress(address)}
          </Text>
          <Text variant="bodyStrong">{tracked ? 'Tracking' : 'Not tracked'}</Text>
        </View>
        <Button label="Profile" size="sm" variant="secondary" onPress={() => openWallet(address)} />
      </View>

      <Field title="NAME">
        <View style={styles.inputRow}>
          <TextInput value={name} onChangeText={setName} maxLength={24} placeholder="Give it a name" placeholderTextColor={color.text.muted} style={[styles.input, { flex: 1 }]} accessibilityLabel="Wallet name" />
          <Button
            label="Save"
            size="sm"
            disabled={name.trim() === (label ?? '')}
            onPress={() => {
              setLabel(address, name);
              toast.ok('Name saved');
            }}
          />
        </View>
      </Field>

      <Field title="ALERTS">
        <Choice value={muted.includes(address) ? 'off' : 'on'} options={['on', 'off'] as const} label={(v) => (v === 'on' ? 'On' : 'Off')} onChange={(v) => (v === 'on') === muted.includes(address) && toggleMute(address)} />
      </Field>

      <Divider />

      <Field title="COPY TRADING" hint={r.on ? rulesSummary(r) : 'Copies show in Tracker. You confirm each one in your wallet.'}>
        <Choice value={r.on ? 'on' : 'off'} options={['off', 'on'] as const} label={(v) => (v === 'on' ? 'On' : 'Off')} onChange={(v) => set({ on: v === 'on' })} />
      </Field>

      {r.on ? (
        <>
          <Field title="PRESET" hint={preset ? PRESET_HINT[preset] : 'Custom'}>
            <Choice value={preset} options={['safe', 'balanced', 'degen'] as const} label={(v) => (v ? PRESET_LABEL[v] : 'Custom')} onChange={(p) => p && set(PRESETS[p])} />
          </Field>

          <Field title="HOW MUCH TO BUY">
            <Choice value={r.mode} options={['fixed', 'match'] as const} label={(v) => (v === 'fixed' ? 'Fixed amount' : 'Match their size')} onChange={(mode) => set({ mode })} />
            {r.mode === 'fixed' ? (
              <Choice value={r.fixedUsd} options={[10, 25, 50, 100, 250] as const} label={(v) => `$${v}`} onChange={(fixedUsd) => set({ fixedUsd })} />
            ) : (
              <>
                <Choice value={r.matchPct} options={[0.01, 0.05, 0.1, 0.25] as const} label={(v) => `${v * 100}%`} onChange={(matchPct) => set({ matchPct })} />
                <Text variant="caption" tone="muted">
                  Max per trade
                </Text>
                <Choice value={r.maxUsd} options={[100, 250, 500, 1000] as const} label={(v) => money(v)} onChange={(maxUsd) => set({ maxUsd })} />
              </>
            )}
            <Text variant="caption" tone="secondary">
              Their $2K buy → you buy {money(copySize(r, 2000))}
            </Text>
          </Field>

          <Field title="ONLY COPY BUYS OVER">
            <Choice value={r.minTheirUsd} options={[0, 100, 500, 1000] as const} label={(v) => (v === 0 ? 'Any' : money(v))} onChange={(minTheirUsd) => set({ minTheirUsd })} />
          </Field>

          <Field title="WHEN THEY SELL">
            <Choice value={r.sells} options={['same', 'all', 'keep'] as const} label={(v) => (v === 'same' ? 'Same %' : v === 'all' ? 'Sell all' : 'Keep')} onChange={(sells) => set({ sells })} />
          </Field>

          <Field title="WARN IF PRICE IS ABOVE THEIR ENTRY BY">
            <Choice value={r.maxLate} options={[0.1, 0.25, 0.5, null] as const} label={pct} onChange={(maxLate) => set({ maxLate })} />
          </Field>

          <Field title="SKIP COINS WITH MC OVER">
            <Choice value={r.maxMcUsd} options={[1e6, 1e7, 1e8, null] as const} label={usd} onChange={(maxMcUsd) => set({ maxMcUsd })} />
          </Field>

          <Field title="TAKE PROFIT ALERT">
            <Choice value={r.tp} options={[0.5, 1, 2, 9, null] as const} label={(v) => (v === null ? 'Off' : `${v + 1}x`)} onChange={(tp) => set({ tp })} />
          </Field>

          <Field title="STOP LOSS ALERT">
            <Choice value={r.sl} options={[0.2, 0.3, 0.5, null] as const} label={(v) => (v === null ? 'Off' : `−${v * 100}%`)} onChange={(sl) => set({ sl })} />
          </Field>

          <Field title="DAILY LIMIT">
            <Choice value={r.dailyUsd} options={[100, 500, 1000, null] as const} label={usd} onChange={(dailyUsd) => set({ dailyUsd })} />
          </Field>

          <Button label="Slippage and quick buy" variant="ghost" onPress={() => router.push('/settings/trading')} />
        </>
      ) : null}

      <Divider />

      {tracked ? (
        <Button
          label="Stop tracking"
          variant="secondary"
          full
          onPress={() => {
            toggleFollow(address);
            forget(address);
            toast.ok('Stopped tracking', label ?? shortAddress(address));
            router.back();
          }}
        />
      ) : (
        <Button label="Track this wallet" full onPress={() => followMany([address])} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  id: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  inputRow: { flexDirection: 'row', gap: space[2], alignItems: 'center' },
  input: { minHeight: 48, paddingHorizontal: space[3], backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline, color: color.text.primary, fontFamily: fontFamily.regular, fontSize: 16, borderRadius: radius.md },
});
