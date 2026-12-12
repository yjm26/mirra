import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { ChevronRight, Plus } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { useFeed, type FeedItem } from '@/features/following/api';
import { useTradeSheet } from '@/features/token';
import { formatUsd, shortAddress, timeAgo } from '@/shared/lib/format';
import { color, fontFamily, hitSlop, motion, space, radius } from '@/shared/theme';
import { Avatar, Button, CoinGeckoCredit, EmptyState, Screen, Segmented, Sheet, Tappable, Text, TokenBadge, toast } from '@/shared/ui';
import { isSolAddress, judge, money, rulesSummary } from '../copy';
import { DEFAULT_RULES, spentToday, useTracker, useWalletLabel } from '../store';

type Tab = 'wallets' | 'copy';

// Tracked wallets, their labels, and the trades your copy rules pick up.
export function TrackerScreen() {
  const followed = useSession((s) => s.followed);
  const rules = useTracker((s) => s.rules);
  const copying = followed.filter((a) => rules[a]?.on);
  const feed = useFeed('following', followed);
  const [tab, setTab] = useState<Tab>('wallets');
  const [adding, setAdding] = useState(false);

  return (
    <Screen refreshControl={<RefreshControl refreshing={feed.isRefetching} onRefresh={() => void feed.refetch()} tintColor={color.text.secondary} />}>
      <View style={styles.top}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'wallets', label: `Wallets ${followed.length}` },
            { value: 'copy', label: `Copy trades ${copying.length}` },
          ]}
        />
        <Pressable hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel="Track a wallet" style={styles.iconBtn} onPress={() => setAdding(true)}>
          <Plus size={20} color={color.text.primary} strokeWidth={1.75} />
        </Pressable>
      </View>

      {tab === 'wallets' ? (
        followed.length === 0 ? (
          <EmptyState icon="users" fill title="No wallets yet" body="Add a wallet or pick one from the leaderboard." action={{ label: 'Track a wallet', onPress: () => setAdding(true) }} secondary={{ label: 'Open leaderboard', onPress: () => router.push('/leaderboard') }} />
        ) : (
          <View>
            {followed.map((a, i) => (
              <WalletRow key={a} address={a} last={feed.data?.find((f) => f.wallet === a)} index={i} />
            ))}
          </View>
        )
      ) : copying.length === 0 ? (
        <EmptyState icon="wallet" fill title="No copy trading yet" body="Turn it on for a tracked wallet." action={{ label: 'Pick a wallet', onPress: () => setTab('wallets') }} />
      ) : (
        <CopyList copying={copying} items={(feed.data ?? []).filter((f) => copying.includes(f.wallet))} loading={feed.isPending} />
      )}

      <CoinGeckoCredit />
      <AddWalletSheet open={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}

function WalletRow({ address, last, index }: { address: string; last: FeedItem | undefined; index: number }) {
  const label = useWalletLabel(address);
  const r = useTracker((s) => s.rules[address]);
  const muted = useSession((s) => s.muted.includes(address));
  const trade = last ? `${last.side === 'buy' ? 'Bought' : 'Sold'} ${last.token.symbol} · ${timeAgo(last.at)}` : null;
  const sub = [label ? shortAddress(address) : null, trade ?? (label ? null : 'No recent trades')].filter(Boolean).join(' · ');
  return (
    <Animated.View entering={motion.enterUp(Math.min(index, 8))}>
      <Tappable style={styles.row} hoverColor={color.bg.raised} onPress={() => router.push({ pathname: '/tracker/[address]', params: { address } })} accessibilityRole="button" accessibilityLabel={`Settings for ${label ?? shortAddress(address)}`}>
        <Avatar seed={address} size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {label ?? shortAddress(address)}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {sub}
            {muted ? ' · Muted' : ''}
          </Text>
        </View>
        {r?.on ? (
          <View style={styles.chipOn}>
            <Text variant="caption" style={{ color: color.accent.on, fontFamily: fontFamily.medium }}>
              Copy {r.mode === 'fixed' ? money(r.fixedUsd) : `${Math.round(r.matchPct * 100)}%`}
            </Text>
          </View>
        ) : null}
        <ChevronRight size={18} color={color.text.muted} strokeWidth={1.75} />
      </Tappable>
    </Animated.View>
  );
}

function CopyList({ copying, items, loading }: { copying: string[]; items: FeedItem[]; loading: boolean }) {
  const rules = useTracker((s) => s.rules);
  return (
    <View style={{ gap: space[3] }}>
      <View style={styles.summary}>
        {copying.map((a) => (
          <CopyingLine key={a} address={a} />
        ))}
      </View>
      <Text variant="label" tone="muted">
        THEIR LATEST TRADES
      </Text>
      {items.length === 0 ? (
        <Text tone="muted">{loading ? 'Loading…' : 'No trades yet.'}</Text>
      ) : (
        items.slice(0, 30).map((f, i) => <Signal key={f.id} item={f} rulesOn={rules[f.wallet] ?? DEFAULT_RULES} index={i} />)
      )}
    </View>
  );
}

function CopyingLine({ address }: { address: string }) {
  const label = useWalletLabel(address);
  const r = useTracker((s) => s.rules[address]) ?? DEFAULT_RULES;
  const spent = useTracker((s) => spentToday(s, address));
  return (
    <Tappable style={styles.copyLine} hoverColor={color.bg.raised} onPress={() => router.push({ pathname: '/tracker/[address]', params: { address } })} accessibilityRole="button">
      <Avatar seed={address} size={24} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {label ?? shortAddress(address)}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {rulesSummary(r)}
        </Text>
      </View>
      {r.dailyUsd !== null ? (
        <Text variant="caption" tone="muted">
          {money(spent)} / {money(r.dailyUsd)} today
        </Text>
      ) : null}
    </Tappable>
  );
}

function Signal({ item, rulesOn, index }: { item: FeedItem; rulesOn: typeof DEFAULT_RULES; index: number }) {
  const label = useWalletLabel(item.wallet);
  const who = label ?? shortAddress(item.wallet);
  const spent = useTracker((s) => spentToday(s, item.wallet));
  const open = useTradeSheet((s) => s.open);
  const v = judge(item, rulesOn, spent);
  const buy = item.side === 'buy';
  const go = () => {
    if (!v.ok) return;
    if (buy) open(item.token, 'buy', null, v.usd, { who, mcUsd: item.mcUsd ?? 0, maxLate: rulesOn.maxLate, copyOf: item.wallet });
    else open(item.token, 'sell', null);
  };
  return (
    <Animated.View entering={motion.enterUp(Math.min(index, 8))} style={styles.signal}>
      <View style={styles.signalTop}>
        <TokenBadge symbol={item.token.symbol} imageUrl={item.token.imageUrl} size={36} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {who} {buy ? 'bought' : 'sold'} {item.token.symbol}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {formatUsd(item.totalUsd)}
            {item.mcUsd ? ` at ${money(item.mcUsd)} MC` : ''} · {timeAgo(item.at)}
          </Text>
        </View>
      </View>
      <View style={styles.signalFoot}>
        <Text variant="caption" tone={v.ok ? 'secondary' : 'muted'} style={{ flex: 1 }} numberOfLines={1}>
          {v.ok ? (buy ? `Your copy: ${money(v.usd)}` : rulesOn.sells === 'all' ? 'Your copy: sell all' : 'Your copy: sell the same share') : `Skipped · ${v.why}`}
        </Text>
        {v.ok ? <Button label={buy ? `Copy ${money(v.usd)}` : 'Sell'} size="sm" variant={buy ? 'primary' : 'secondary'} onPress={go} /> : null}
      </View>
    </Animated.View>
  );
}

function AddWalletSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const followMany = useSession((s) => s.followMany);
  const followed = useSession((s) => s.followed);
  const setLabel = useTracker((s) => s.setLabel);
  const [address, setAddress] = useState('');
  const [name, setName] = useState('');
  const valid = isSolAddress(address);
  const already = valid && followed.includes(address.trim());

  const add = () => {
    const a = address.trim();
    followMany([a]);
    if (name.trim()) setLabel(a, name);
    toast.ok('Tracking', name.trim() || shortAddress(a));
    setAddress('');
    setName('');
    onClose();
    router.push({ pathname: '/tracker/[address]', params: { address: a } });
  };

  return (
    <Sheet open={open} onClose={onClose} label="Track a wallet">
      <View style={{ gap: space[3] }}>
        <Text variant="title">Track a wallet</Text>
        <View style={styles.inputRow}>
          <TextInput value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} placeholder="Wallet address" placeholderTextColor={color.text.muted} style={[styles.input, { flex: 1 }]} accessibilityLabel="Wallet address" />
          <Button
            label="Paste"
            size="sm"
            variant="secondary"
            onPress={async () => {
              const t = await Clipboard.getStringAsync().catch(() => '');
              if (t) setAddress(t.trim());
            }}
          />
        </View>
        <TextInput value={name} onChangeText={setName} maxLength={24} placeholder="Name (optional)" placeholderTextColor={color.text.muted} style={styles.input} accessibilityLabel="Wallet name" />
        {address && !valid ? (
          <Text variant="caption" tone="down">
            Not a Solana address
          </Text>
        ) : already ? (
          <Text variant="caption" tone="muted">
            Already tracked
          </Text>
        ) : null}
        <Button label="Track" full disabled={!valid || already} onPress={add} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: { width: 36, height: 36, backgroundColor: color.bg.surface, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.hairline },
  chipOn: { backgroundColor: color.accent.fill, paddingHorizontal: space[2], paddingVertical: 3, borderRadius: radius.pill },
  summary: { backgroundColor: color.bg.surface, borderRadius: radius.lg, overflow: 'hidden' },
  copyLine: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3] },
  signal: { backgroundColor: color.bg.surface, padding: space[3], gap: space[3], borderRadius: radius.lg, overflow: 'hidden' },
  signalTop: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  signalFoot: { flexDirection: 'row', alignItems: 'center', gap: space[3], borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border.hairline, paddingTop: space[3] },
  inputRow: { flexDirection: 'row', gap: space[2], alignItems: 'center' },
  input: { minHeight: 48, paddingHorizontal: space[3], backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline, color: color.text.primary, fontFamily: fontFamily.regular, fontSize: 16, borderRadius: radius.md },
});
