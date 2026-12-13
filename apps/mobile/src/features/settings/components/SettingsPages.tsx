import { useMemo, useState } from 'react';
import { DevSettings, Platform, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Copy, Trash2, Zap } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useConnectWallet, useSession } from '@/features/session';
import { useCoinSheet } from '@/features/token';
import { feeText, useMirraFee } from '@/features/token/api';
import { DEV_STATES, useDevState } from '@/shared/lib/devState';
import { formatUsd, shortAddress } from '@/shared/lib/format';
import { APPEARANCE_KEY, appearance, color, fontFamily, space, type Appearance, radius } from '@/shared/theme';
import { storage } from '@/shared/lib/storage';
import { Avatar, Button, Field, Header, Screen, Text, TokenBadge, toast } from '@/shared/ui';
import { useNotificationPermission } from '../useNotificationPermission';

export function AccountSettings() {
  const { walletAddress } = useSession();
  const { disconnect } = useConnectWallet();
  return (
    <Screen>
      <Header title="Wallet" back />
      <View style={styles.card}>
        <View style={styles.walletRow}>
          <Avatar seed={walletAddress ?? 'mirra'} size={44} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.cardTitle}>{walletAddress ? shortAddress(walletAddress) : 'Not connected'}</Text>
            <Text variant="caption" tone="muted">
              {walletAddress ? 'Solana Mobile Wallet Adapter' : 'Connect your Solana wallet to trade & track PnL'}
            </Text>
          </View>
          {walletAddress ? (
            <Pressable
              style={styles.pill}
              onPress={() => {
                void Clipboard.setStringAsync(walletAddress).catch(() => {});
                toast.ok('Address copied');
              }}
            >
              <Copy size={14} color={color.text.primary} strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>
        {walletAddress ? (
          <Button label="Disconnect wallet" variant="danger" full onPress={disconnect} />
        ) : (
          <Button label="Connect wallet" full onPress={() => router.push('/connect')} />
        )}
      </View>
    </Screen>
  );
}

const permissionCopy = { granted: 'On', denied: 'Blocked in system settings', undetermined: 'Off', unsupported: 'Not available on web', unknown: '…' } as const;
const ALERT_THRESHOLDS = [100, 500, 1000, 5000, 10000] as const;

export function NotificationSettings() {
  const { minAlertUsd, setMinAlertUsd, dumpAlertsEnabled, setDumpAlertsEnabled, priceAlerts, removePriceAlert } = useSession();
  const notif = useNotificationPermission();
  const dumpsOn = dumpAlertsEnabled !== false;
  const activeAlerts = useMemo(() => (priceAlerts ?? []).filter((a) => !a.triggered), [priceAlerts]);
  return (
    <Screen>
      <Header title="Notifications" back />
      <View style={styles.card}>
        <View style={styles.line}>
          <Text style={styles.cardTitle}>Push notifications</Text>
          <Text variant="caption" tone="muted">
            {permissionCopy[notif.state]}
          </Text>
        </View>
        {notif.state === 'undetermined' || notif.state === 'denied' ? (
          <Button label={notif.state === 'denied' ? 'Open system settings' : 'Enable notifications'} full onPress={notif.request} />
        ) : null}
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Whale & Dev dump alerts</Text>
          <Switch
            value={dumpsOn}
            onValueChange={(v) => {
              Haptics.selectionAsync().catch(() => {});
              setDumpAlertsEnabled(v);
              toast.ok(v ? 'Dump alerts enabled' : 'Dump alerts paused');
            }}
            trackColor={{ false: color.bg.raised, true: color.pnl.up }}
            thumbColor={color.text.primary}
          />
        </View>
        <Text variant="caption" tone="muted">
          A dev or top-10 whale sells $2K+ of a coin you hold, copied or starred.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Minimum trade size</Text>
          <Text style={styles.cardVal}>${minAlertUsd.toLocaleString('en-US')}</Text>
        </View>
        <Text variant="caption" tone="muted">
          Only alert when a tracked wallet trades at least this amount.
        </Text>
        <View style={styles.pills}>
          {ALERT_THRESHOLDS.map((v) => {
            const on = minAlertUsd === v;
            return (
              <Pressable
                key={v}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setMinAlertUsd(v);
                  toast.ok(`Alert threshold set to $${v.toLocaleString('en-US')}`);
                }}
                style={[styles.pill, on && styles.pillOn]}
              >
                <Text style={[styles.pillText, on && styles.pillTextOn]}>
                  {v >= 1000 ? `$${v / 1000}K` : `$${v}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Active price alerts</Text>
          <Text style={styles.cardVal}>{activeAlerts.length}</Text>
        </View>
        {activeAlerts.length === 0 ? (
          <Text variant="caption" tone="muted">
            No active price targets. Tap the bell on any token to set one.
          </Text>
        ) : (
          <View style={{ gap: space[2] }}>
            {activeAlerts.map((a) => (
              <View key={a.id} style={styles.alertRow}>
                <Pressable
                  style={styles.alertMain}
                  onPress={() => useCoinSheet.getState().open(a.mint)}
                  accessibilityRole="button"
                >
                  <TokenBadge symbol={a.symbol} imageUrl={a.imageUrl} size={32} />
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={styles.alertSym} numberOfLines={1}>
                      {a.symbol}
                    </Text>
                    <Text variant="caption" tone="muted">
                      {a.direction === 'above' ? 'Above' : 'Below'} {formatUsd(a.targetPriceUsd)}
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    removePriceAlert(a.id);
                  }}
                  hitSlop={8}
                  style={styles.alertDel}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${a.symbol} alert`}
                >
                  <Trash2 size={15} color={color.text.muted} strokeWidth={1.9} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
}

const QUICK_PRESETS = [10, 25, 50, 100, 250] as const;
const SLIP_PRESETS = [0.005, 0.01, 0.03, 0.05] as const;
const cleanNum = (s: string) => s.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

export function TradingSettings() {
  const { quickBuyUsd, setQuickBuyUsd, slippage, setSlippage } = useSession();
  const feeBps = useMirraFee();
  const [usdText, setUsdText] = useState(String(quickBuyUsd));
  const [slipText, setSlipText] = useState(String(Number((slippage * 100).toFixed(2))));

  const parsedUsd = Number(usdText);
  const usdValid = Number.isFinite(parsedUsd) && parsedUsd >= 1 && parsedUsd <= 10_000;
  const usdChanged = usdValid && Math.round(parsedUsd * 100) / 100 !== quickBuyUsd;

  const parsedSlip = Number(slipText);
  const slipValid = Number.isFinite(parsedSlip) && parsedSlip >= 0.1 && parsedSlip <= 25;
  const slipChanged = slipValid && Math.abs(parsedSlip / 100 - slippage) > 0.0001;

  const pickUsd = (v: number) => {
    Haptics.selectionAsync().catch(() => {});
    setQuickBuyUsd(v);
    setUsdText(String(v));
    toast.ok(`Quick Zap set to $${v}`);
  };

  const pickSlip = (v: number) => {
    Haptics.selectionAsync().catch(() => {});
    setSlippage(v);
    setSlipText(String(Number((v * 100).toFixed(2))));
    toast.ok(`Max slippage set to ${Number((v * 100).toFixed(2))}%`);
  };

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Header title="Trading" back />

      {/* Quick Zap Card */}
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View style={styles.cardTitleRow}>
            <Zap size={15} color={color.text.primary} fill={color.text.primary} strokeWidth={1.5} />
            <Text style={styles.cardTitle}>Quick Zap</Text>
          </View>
          <Text style={styles.cardVal}>${quickBuyUsd}</Text>
        </View>
        <Text variant="caption" tone="muted">
          Default amount when you tap the lightning button on any token.
        </Text>
        <View style={styles.pills}>
          {QUICK_PRESETS.map((v) => {
            const on = quickBuyUsd === v;
            return (
              <Pressable key={v} onPress={() => pickUsd(v)} style={[styles.pill, on && styles.pillOn]}>
                <Text style={[styles.pillText, on && styles.pillTextOn]}>${v}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.customRow}>
          <Text style={styles.prefix}>$</Text>
          <TextInput
            value={usdText}
            onChangeText={(t) => setUsdText(cleanNum(t))}
            keyboardType="decimal-pad"
            placeholder="Custom USD"
            placeholderTextColor={color.text.muted}
            style={styles.customInput}
            accessibilityLabel="Custom quick buy amount in USD"
          />
          <Pressable
            disabled={!usdChanged}
            onPress={() => pickUsd(Math.round(parsedUsd * 100) / 100)}
            style={[styles.saveBtn, !usdChanged && styles.saveBtnOff]}
          >
            <Text style={[styles.saveBtnText, !usdChanged && styles.saveBtnTextOff]}>Save</Text>
          </Pressable>
        </View>
      </View>

      {/* Max Slippage Card */}
      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Max slippage</Text>
          <Text style={styles.cardVal}>{Number((slippage * 100).toFixed(2))}%</Text>
        </View>
        <Text variant="caption" tone="muted">
          Swaps revert if price moves more than this before landing.
        </Text>
        <View style={styles.pills}>
          {SLIP_PRESETS.map((v) => {
            const on = Math.abs(slippage - v) < 0.0001;
            return (
              <Pressable key={v} onPress={() => pickSlip(v)} style={[styles.pill, on && styles.pillOn]}>
                <Text style={[styles.pillText, on && styles.pillTextOn]}>{Number((v * 100).toFixed(1))}%</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.customRow}>
          <TextInput
            value={slipText}
            onChangeText={(t) => setSlipText(cleanNum(t))}
            keyboardType="decimal-pad"
            placeholder="Custom %"
            placeholderTextColor={color.text.muted}
            style={styles.customInput}
            accessibilityLabel="Custom max slippage percentage"
          />
          <Text style={styles.prefix}>%</Text>
          <Pressable
            disabled={!slipChanged}
            onPress={() => pickSlip(Math.round(parsedSlip * 100) / 10_000)}
            style={[styles.saveBtn, !slipChanged && styles.saveBtnOff]}
          >
            <Text style={[styles.saveBtnText, !slipChanged && styles.saveBtnTextOff]}>Save</Text>
          </Pressable>
        </View>
        {slippage > 0.05 ? (
          <Text variant="caption" tone="down">
            High slippage increases front-run risk on thin pools.
          </Text>
        ) : null}
      </View>

      <Text variant="caption" tone="muted" align="center">
        {feeBps === null ? '' : `${feeText(feeBps)} · `}Swaps routed via Jupiter Swap V2
      </Text>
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
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Theme</Text>
        <View style={styles.pills}>
          {(['dark', 'light', 'system'] as const).map((v) => {
            const on = picked === v;
            return (
              <Pressable
                key={v}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  storage.setItem(APPEARANCE_KEY, v);
                  setPicked(v);
                  if (v === appearance) return;
                  if (Platform.OS === 'web') globalThis.location?.reload();
                  else if (__DEV__) DevSettings.reload();
                }}
                style={[styles.pill, on && styles.pillOn, { flex: 1, alignItems: 'center' }]}
              >
                <Text style={[styles.pillText, on && styles.pillTextOn]}>{LABEL[v]}</Text>
              </Pressable>
            );
          })}
        </View>
        {pending ? (
          <Text variant="caption" tone="muted">
            Reopen Mirra to apply.
          </Text>
        ) : null}
      </View>
    </Screen>
  );
}

const LEGAL = [
  ['Not financial advice', 'Public on-chain data only.'],
  ['Your keys', 'You sign in your wallet. We never hold funds or keys.'],
  ['Data', 'Market data: CoinGecko. Wallet history: Helius.'],
  ['xStocks', 'Not for US persons.'],
  ['What we store', 'Your push token, the wallets you track, a random app ID with your connected wallet, and trades you make in Mirra.'],
] as const;

export function LegalSettings() {
  return (
    <Screen>
      <Header title="Legal and Privacy" back />
      <View style={styles.legalCard}>
        {LEGAL.map(([t, b], i) => (
          <View key={t} style={[styles.legalRow, i < LEGAL.length - 1 && styles.legalDivide]}>
            <Text style={styles.cardTitle}>{t}</Text>
            <Text variant="caption" tone="muted">
              {b}
            </Text>
          </View>
        ))}
      </View>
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
  card: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: space[4],
    gap: space[3],
  },
  walletRow: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  legalCard: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  legalRow: { padding: space[4], gap: 3 },
  legalDivide: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.hairline },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardTitle: { fontFamily: fontFamily.display, fontSize: 16, color: color.text.primary },
  cardVal: { fontFamily: fontFamily.display, fontSize: 15, color: color.text.secondary, fontVariant: ['tabular-nums'] },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: color.bg.base,
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  pillOn: { backgroundColor: color.bg.raised, borderColor: color.border.strong },
  pillText: { fontFamily: fontFamily.medium, fontSize: 13, color: color.text.muted, fontVariant: ['tabular-nums'] },
  pillTextOn: { color: color.text.primary },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: color.bg.base,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border.hairline,
    paddingHorizontal: space[3],
    height: 44,
  },
  prefix: { fontFamily: fontFamily.medium, fontSize: 15, color: color.text.muted },
  customInput: { flex: 1, color: color.text.primary, fontFamily: fontFamily.medium, fontSize: 15, fontVariant: ['tabular-nums'] },
  saveBtn: {
    height: 30,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: color.accent.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnOff: { backgroundColor: color.bg.raised },
  saveBtnText: { fontFamily: fontFamily.display, fontSize: 12, color: color.accent.on },
  saveBtnTextOff: { color: color.text.muted },
  input: { minHeight: 48, paddingHorizontal: space[3], backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline, color: color.text.primary, fontFamily: fontFamily.regular, fontSize: 16, borderRadius: radius.md },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingTop: space[2], borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.border.hairline },
  alertMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3] },
  alertSym: { fontFamily: fontFamily.display, fontSize: 14, color: color.text.primary },
  alertDel: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
