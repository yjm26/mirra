import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import Svg, { Path } from 'react-native-svg';
import { ArrowLeftRight, BadgeCheck, CalendarDays, Clock, Copy, History, Settings, Share as ShareIcon } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { useShareCard } from '@/features/token';
import { FeedList, HoldingRow, useWalletProfile } from '@/features/wallet-profile';
import { formatCount, formatDuration, formatPct, formatSignedPct, formatUsd, shortAddress } from '@/shared/lib/format';
import { color, fontFamily, hitSlop, radius, space } from '@/shared/theme';
import { Avatar, Button, CoinGeckoCredit, EmptyState, LineChart, Screen, Segmented, Skeleton, Tabs, Text, toast } from '@/shared/ui';
import { openWallet } from '@/features/wallet-profile/open';

const RANGES = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'all', label: 'All' },
] as const;

const month = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

// Your own profile: who you are, what your wallet holds, what it did.
export function ProfileScreen() {
  const { username, walletAddress, followed, joinedAt } = useSession();
  const q = useWalletProfile(walletAddress ?? '');
  const p = walletAddress ? q.data : undefined;
  const [range, setRange] = useState<'24h' | '7d' | '30d' | 'all'>('7d');
  const [list, setList] = useState<'positions' | 'activity'>('positions');
  const [at, setAt] = useState<number | null>(null);
  const s = p?.stats[range] ?? p?.stats['30d'];
  const value = p?.portfolioUsd ?? 0;
  const [whole, cents] = formatUsd(value).split('.');
  const pt = at !== null && s ? s.series[at] : undefined;
  const openShare = useShareCard((x) => x.open);
  const displayName = username ? `@${username}` : walletAddress ? shortAddress(walletAddress) : 'Your wallet';

  const shareMe = () => {
    if (walletAddress && s) {
      openShare({
        wallet: walletAddress,
        token: null,
        title: username ? `@${username}` : shortAddress(walletAddress),
        pnlUsd: s.realizedUsd,
        roi: s.roi,
        sub: `${range === 'all' ? 'All-time' : range} realized${s.winRate !== null ? ` · ${formatPct(s.winRate)} win` : ''}`,
        range,
      });
      return;
    }
    void Share.share({ message: `Mirra${walletAddress ? `: ${walletAddress}` : ''}` }).catch(() => {});
    toast.ok('Connect wallet to share PnL card');
  };

  return (
    <Screen>
      <View style={styles.topBar}>
        <Round label="Share profile" onPress={shareMe}>
          <ShareIcon size={18} color={color.text.primary} strokeWidth={1.75} />
        </Round>
        <Round label="Activity" onPress={() => setList('activity')}>
          <History size={18} color={color.text.primary} strokeWidth={1.75} />
        </Round>
        <Round label="Settings" onPress={() => router.push('/settings')}>
          <Settings size={18} color={color.text.primary} strokeWidth={1.75} />
        </Round>
      </View>

      <View style={{ gap: space[3] }}>
        <Avatar seed={walletAddress ?? 'mirra'} size={72} />
        <View style={{ gap: 2 }}>
          <View style={styles.nameRow}>
            <Text variant="title" numberOfLines={1} style={{ flexShrink: 1 }}>
              {displayName}
            </Text>
            {p?.seeker != null ? (
              <View style={styles.seeker} accessibilityLabel={`Seeker owner, Genesis Token ${p.seeker}`}>
                <BadgeCheck size={13} color={color.text.primary} strokeWidth={2} />
                <Text variant="caption" style={styles.seekerText}>
                  Seeker #{p.seeker}
                </Text>
              </View>
            ) : null}
          </View>
          {walletAddress ? (
            <Pressable
              style={styles.inline}
              hitSlop={hitSlop}
              onPress={() => {
                void Clipboard.setStringAsync(walletAddress).catch(() => {});
                toast.ok('Address copied');
              }}
            >
              <Text variant="caption" tone="muted">
                Copy wallet address
              </Text>
              <Copy size={12} color={color.text.muted} strokeWidth={1.75} />
            </Pressable>
          ) : (
            <Text tone="muted">Connect a Solana wallet to track your PnL</Text>
          )}
        </View>
        <Pressable onPress={() => router.push('/tracker')} accessibilityRole="link" style={styles.inline}>
          <Text variant="bodyStrong">{followed.length}</Text>
          <Text tone="muted">Tracked wallets</Text>
        </Pressable>
        <View style={styles.meta}>
          <Meta icon={Clock} label={p?.avgHoldMins != null ? `${formatDuration(p.avgHoldMins)} hold time` : 'No hold time'} />
          <Meta icon={ArrowLeftRight} label={`${formatCount(p?.stats['30d'].trades ?? 0)} trades`} />
          <Meta icon={CalendarDays} label={joinedAt ? `Joined ${month(joinedAt)}` : 'Joined today'} />
        </View>
      </View>

      <View style={styles.rule} />

      <View style={styles.hero}>
        <View style={styles.head}>
          <Text style={styles.big}>
            {whole}
            <Text style={[styles.big, { color: color.text.muted }]}>.{cents}</Text>
          </Text>
          <Segmented value={range} options={!p || p.stats.all ? RANGES : RANGES.slice(0, 3)} onChange={(r) => (setAt(null), setRange(r))} />
        </View>
        {walletAddress && q.isPending ? (
          <Skeleton height={150} />
        ) : s && s.series.length > 1 ? (
          <>
            <View style={styles.inline}>
              <HeroPnl value={pt ? pt.usd : s.realizedUsd} />
              <Text variant="caption" tone="muted">
                realized {range}
                {s.roi !== null && !pt ? ` · ${formatSignedPct(s.roi)}` : ''}
              </Text>
            </View>
            <LineChart data={s.series.map((x) => x.usd)} height={150} onScrub={setAt} />
          </>
        ) : (
          <View style={styles.empty}>
            <Text tone="muted">--</Text>
            <Wave />
            <Text tone="muted" align="center">
              No positions yet
            </Text>
          </View>
        )}
      </View>

      <View style={{ gap: space[2] }}>
        <Tabs
          value={list}
          onChange={setList}
          options={[
            { value: 'positions', label: `Positions (${p?.holdings.length ?? 0})` },
            { value: 'activity', label: 'Activity' },
          ]}
        />
        {!walletAddress ? (
          <EmptyState title="No wallet yet" body="Connect a wallet to see your positions." action={{ label: 'Connect wallet', onPress: () => router.push('/connect') }} />
        ) : list === 'activity' ? (
          <FeedList address={walletAddress} />
        ) : p && p.holdings.length ? (
          p.holdings.map((h, i) => <HoldingRow key={h.token.address} i={i} h={h} />)
        ) : p ? (
          <EmptyState title="Nothing held" body="Tokens you buy show up here." action={{ label: 'Find a token', onPress: () => router.push('/discover') }} />
        ) : null}
      </View>
      {walletAddress ? <Button label="Full PnL breakdown" variant="secondary" onPress={() => openWallet(walletAddress)} /> : null}
      <CoinGeckoCredit />
      <View style={{ height: space[6] }} />
    </Screen>
  );
}

// Flat line placeholder for an empty chart.
function HeroPnl({ value }: { value: number }) {
  return (
    <Text variant="numberSm" tone={value > 0 ? 'up' : value < 0 ? 'down' : 'muted'}>
      {value > 0 ? '+' : value < 0 ? '−' : ''}
      {formatUsd(Math.abs(value))}
    </Text>
  );
}

export function Wave({ inverse }: { inverse?: boolean } = {}) {
  const d = Array.from({ length: 41 }, (_, i) => `${i ? 'L' : 'M'}${i * 7.5} ${50 - Math.sin((i / 40) * Math.PI * 4) * 24}`).join(' ');
  return (
    <Svg width="100%" height={100} viewBox="0 0 300 100" preserveAspectRatio="none">
      <Path d={d} stroke={inverse ? color.onInverse.hairline : color.border.strong} strokeWidth={2} fill="none" />
    </Svg>
  );
}

function Round({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel={label} style={styles.round}>
      {children}
    </Pressable>
  );
}

function Meta({ icon: Icon, label }: { icon: typeof Clock; label: string }) {
  return (
    <View style={styles.inline}>
      <Icon size={14} color={color.text.muted} strokeWidth={1.75} />
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', gap: space[2] },
  hero: { backgroundColor: color.bg.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: color.border.hairline, padding: space[5], gap: space[2], overflow: 'hidden' },
  round: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline, borderRadius: radius.pill },
  edit: { position: 'absolute', right: -2, bottom: -2, width: 24, height: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: color.accent.fill, borderWidth: 2, borderColor: color.bg.base, borderRadius: radius.pill },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  seeker: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, backgroundColor: color.bg.raised, paddingHorizontal: space[2] + 2, paddingVertical: 3 },
  seekerText: { color: color.text.primary, fontFamily: fontFamily.medium },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: space[4] },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: color.border.hairline },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  big: { fontFamily: fontFamily.display, fontSize: 36, lineHeight: 42, letterSpacing: -1.2, color: color.text.primary, fontVariant: ['tabular-nums'] },
  empty: { gap: space[2], paddingVertical: space[2] },
});
