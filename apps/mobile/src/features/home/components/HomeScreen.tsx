import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import { Bell, Share2 } from 'lucide-react-native';
import { useCoinSheet, useShareCard } from '@/features/token';
import { useSession } from '@/features/session';
import Svg, { Path } from 'react-native-svg';
import { CoinGeckoCredit, Card, EmptyState, LineChart, ListSkeleton, MirraMark, QueryView, Screen, Segmented, Skeleton, Tappable, Text, TokenBadge } from '@/shared/ui';
import { formatPct, formatUsd } from '@/shared/lib/format';
import { color, hitSlop, motion, space, radius , fontFamily } from '@/shared/theme';
import { useTrendingTokens } from '@/features/discover/api';
import { TrendingInfo } from '@/features/discover/components/TrendingInfo';
import { useMarket, useTopTrades, type MarketRow } from '../api';
import { Wave } from '@/features/profile';
import { useWalletProfile } from '@/features/wallet-profile';
import { TopTradeCard } from './TopTradeCard';

const RANGES = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'all', label: 'All' },
] as const;
type Range = (typeof RANGES)[number]['value'];
const LISTS = [
  { value: 'memes', label: 'Memecoins' },
  { value: 'stocks', label: 'Stocks' },
  { value: 'watchlist', label: 'Watchlist' },
] as const;

export function HomeScreen() {
  const [at, setAt] = useState<number | null>(null);
  const [range, setRange] = useState<Range>('7d');
  const [list, setList] = useState<(typeof LISTS)[number]['value']>('memes');
  const share = useShareCard((s) => s.open);
  const wallet = useSession((s) => s.walletAddress);
  const mine = useWalletProfile(wallet ?? '');
  const sharePnl = () => {
    const st = wallet ? (mine.data?.stats[range] ?? mine.data?.stats['30d']) : undefined;
    if (!wallet || !st) return router.push('/connect');
    share({ wallet, token: null, title: 'Realized PnL', pnlUsd: st.realizedUsd, roi: st.roi, sub: `Realized · ${range === 'all' ? 'all time' : range}` });
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={mine.isRefetching} onRefresh={() => void mine.refetch()} tintColor={color.text.secondary} />}>
      <View style={styles.top}>
        <MirraMark size={30} />
        <View style={styles.topRight}>
          <Pressable hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel="Alerts" style={styles.iconBtn} onPress={() => router.push('/alerts')}>
            <Bell size={18} color={color.text.secondary} strokeWidth={1.75} />
          </Pressable>
          <Pressable hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel="Share PnL card" style={styles.iconBtn} onPress={sharePnl}>
            <Share2 size={18} color={color.text.secondary} strokeWidth={1.75} />
          </Pressable>
        </View>
      </View>

      <Balance wallet={wallet} at={at} setAt={setAt} range={range} setRange={setRange} />

      <TopTradesStrip />

      <View style={styles.listTabs}>
        <Segmented value={list} options={LISTS} onChange={setList} />
      </View>
      {list === 'memes' ? <Memes /> : list === 'stocks' ? <Stocks /> : <Watchlist />}
      <CoinGeckoCredit />
    </Screen>
  );
}

// Real balance of the connected wallet; realized PnL for the range under it.
function Balance({ wallet, at, setAt, range, setRange }: { wallet: string | null; at: number | null; setAt: (i: number | null) => void; range: Range; setRange: (r: Range) => void }) {
  const q = useWalletProfile(wallet ?? '');
  if (!wallet) {
    return (
      <View style={styles.hero}>
        <Text style={[styles.balance, styles.onHero]}>
          $0<Text style={[styles.balance, styles.heroCents]}>.00</Text>
        </Text>
        <Text variant="caption" tone="onInverseMuted">
          Connect a wallet to see your balance
        </Text>
        <Wave inverse />
        <Pressable accessibilityRole="button" style={styles.heroBtn} onPress={() => router.push('/connect')}>
          <Text variant="bodyStrong" style={{ color: color.bg.inverse }}>
            Connect wallet
          </Text>
        </Pressable>
      </View>
    );
  }
  if (q.isPending)
    return (
      <View style={styles.hero}>
        <BalanceSkeleton />
      </View>
    );
  const p = q.data;
  const st = p?.stats[range] ?? p?.stats['30d'];
  const series = st?.series.map((x) => x.usd) ?? [];
  const point = at !== null && at < series.length ? at : null;
  const [whole, cents] = formatUsd(p?.portfolioUsd ?? 0).split('.');
  return (
    <Animated.View entering={motion.fadeIn} style={styles.hero}>
      <Text style={[styles.balance, styles.onHero]} accessibilityLabel={`Balance ${formatUsd(p?.portfolioUsd ?? 0)}`}>
        {whole}
        <Text style={[styles.balance, styles.heroCents]}>.{cents}</Text>
      </Text>
      <View style={styles.changeRow}>
        <HeroPnl value={point !== null ? series[point]! : (st?.realizedUsd ?? 0)} />
        <Text variant="caption" tone="onInverseMuted">
          realized {range}
        </Text>
      </View>
      {series.length > 1 ? <LineChart data={series} height={150} onScrub={setAt} inverse /> : <Wave inverse />}
      <View style={{ alignItems: 'flex-end' }}>
        <Segmented value={range} options={!p || p.stats.all ? RANGES : RANGES.slice(0, 3)} onChange={(r) => (setAt(null), setRange(r))} inverse />
      </View>
    </Animated.View>
  );
}

function HeroPnl({ value }: { value: number }) {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return (
    <Text variant="numberSm" tone={value > 0 ? 'onInverseUp' : value < 0 ? 'onInverseDown' : 'onInverseMuted'}>
      {sign}
      {formatUsd(Math.abs(value))}
    </Text>
  );
}

function BalanceSkeleton() {
  return (
    <View style={{ gap: space[3] }}>
      <Skeleton width={200} height={44} />
      <Skeleton width={140} height={18} />
      <Skeleton height={150} />
    </View>
  );
}

function TopTradesStrip() {
  const trades = useTopTrades();
  if (!trades.data?.length) return null;
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="heading">Top trades today</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2], paddingRight: space[5] }} style={{ marginRight: -space[5] }}>
        {trades.data.map((t, i) => (
          <Animated.View key={t.id} entering={motion.enterUp(i)}>
            <TopTradeCard t={t} />
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

// Seven days of price as one flat line.
function Spark({ data }: { data: number[] }) {
  if (data.length < 2) return <View style={{ width: 56 }} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const d = data.map((v, i) => `${i ? 'L' : 'M'}${((i / (data.length - 1)) * 56).toFixed(1)} ${(2 + (1 - (v - min) / (max - min || 1)) * 20).toFixed(1)}`).join(' ');
  return (
    <Svg width={56} height={24}>
      <Path d={d} stroke={(data.at(-1) ?? 0) >= (data[0] ?? 0) ? color.pnl.up : color.pnl.down} strokeWidth={1.5} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}

const changeText = (pct: number) => `${pct >= 0 ? '▲' : '▼'} ${formatPct(Math.abs(pct), Math.abs(pct) >= 1 ? 0 : 2)}`;

function TokenRow({ symbol, sub, value, pct, image, spark, onPress }: { symbol: string; sub: string; value: string; pct: number | null; image?: string | null; spark?: number[]; onPress: () => void }) {
  return (
    <Tappable style={styles.row} hoverColor={color.bg.raised} onPress={onPress} accessibilityRole="link" accessibilityLabel={`Open ${symbol}`}>
      <TokenBadge symbol={symbol} size={40} imageUrl={image} />
      <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {symbol}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {sub}
        </Text>
      </View>
      {spark ? <Spark data={spark} /> : null}
      <View style={{ alignItems: 'flex-end', gap: 2, minWidth: 84 }}>
        <Text variant="numberSm">{value}</Text>
        {pct !== null ? (
          <View style={[styles.pct, { backgroundColor: pct >= 0 ? color.pnl.up : color.pnl.down }]}>
            <Text variant="caption" style={styles.pctText}>
              {changeText(pct)}
            </Text>
          </View>
        ) : null}
      </View>
    </Tappable>
  );
}

const openToken = (address: string) => useCoinSheet.getState().open(address);

// Trending Solana memecoins (CoinGecko on-chain), with Mirra's mindshare.
function Memes() {
  const q = useTrendingTokens('24h');
  return (
    <QueryView query={q} loading={<ListSkeleton count={5} />}>
      {(rows) => (
        <View style={{ gap: space[3] }}>
          <TrendingInfo window="24h" />
          <View style={styles.group}>
          {rows.slice(0, 12).map((r) => (
            <TokenRow
              key={r.token.address}
              symbol={r.token.symbol}
              image={r.token.imageUrl}
              sub={r.mindsharePct !== null ? `${formatPct(r.mindsharePct)} mindshare · ${r.token.name}` : r.token.name}
              value={r.fdvUsd !== null ? `${formatUsd(r.fdvUsd, true)} ${r.capIsFdv ? 'FDV' : 'MC'}` : '—'}
              pct={r.change24hPct}
              onPress={() => openToken(r.token.address)}
            />
          ))}
          </View>
          <Tappable style={styles.more} accessibilityRole="link" onPress={() => router.push('/discover')}>
            <Text variant="bodyStrong">All trending ›</Text>
          </Tappable>
        </View>
      )}
    </QueryView>
  );
}

// Tokenized stocks (xStocks) on Solana. Each opens its token page.
function Stocks() {
  const q = useMarket();
  const open = (r: MarketRow) => r.mint && openToken(r.mint);
  return (
    <QueryView query={q} loading={<ListSkeleton count={5} />} isEmpty={(d) => d.length === 0}>
      {(rows) => (
        <View style={styles.group}>
          {rows.map((r) => (
            <TokenRow
              key={r.id}
              symbol={r.symbol}
              image={r.imageUrl}
              sub={r.name}
              value={r.priceUsd !== null ? formatUsd(r.priceUsd) : '—'}
              pct={r.change24hPct}
              spark={r.spark}
              onPress={() => open(r)}
            />
          ))}
        </View>
      )}
    </QueryView>
  );
}

function Watchlist() {
  return (
    <Card>
      <EmptyState
        icon="star"
        title="Nothing starred yet"
        body="Star a token to add it."
        action={{ label: 'Browse tokens', onPress: () => router.push('/discover') }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 40 },
  topRight: { flexDirection: 'row', gap: space[2] },
  hero: { backgroundColor: color.bg.inverse, borderRadius: radius.xl, padding: space[5], gap: space[2], overflow: 'hidden' },
  onHero: { color: color.onInverse.primary },
  heroCents: { color: color.onInverse.muted },
  heroBtn: { marginTop: space[2], minHeight: 48, borderRadius: radius.pill, backgroundColor: color.onInverse.primary, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 36, height: 36, backgroundColor: color.bg.surface, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  balance: { fontFamily: 'Switzer-Light', fontSize: 48, lineHeight: 54, letterSpacing: -1.2, color: color.text.primary, fontVariant: ['tabular-nums'] },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: -space[1] },
  listTabs: { marginTop: space[2] },
  more: { paddingVertical: space[3], alignItems: 'center' },
  group: { backgroundColor: color.bg.surface, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], paddingHorizontal: space[4], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.hairline },
  pct: { borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2, minWidth: 62, alignItems: 'flex-end' },
  pctText: { color: '#FFFFFF', fontFamily: fontFamily.medium, fontVariant: ['tabular-nums'] },
});
