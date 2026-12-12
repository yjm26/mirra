import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import { Share2, Star } from 'lucide-react-native';
import { useShareCard } from '@/features/token';
import { useSession } from '@/features/session';
import { CoinGeckoCredit, Avatar, Card, EmptyState, LineChart, MirraMark, PnlText, QueryView, Screen, Segmented, Skeleton, Tappable, Text, TokenBadge } from '@/shared/ui';
import { formatPct, formatUsd } from '@/shared/lib/format';
import type { Range } from '@/shared/lib/mock';
import { color, hitSlop, motion, radius, space } from '@/shared/theme';
import { usePortfolio, useTopTrades, useTrending } from '../api';
import { TopTradeCard } from './TopTradeCard';

const RANGES = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'all', label: 'All' },
] as const;
const LISTS = [
  { value: 'holdings', label: 'Holdings' },
  { value: 'trending', label: 'Trending' },
  { value: 'watchlist', label: 'Watchlist' },
] as const;

export function HomeScreen() {
  const portfolio = usePortfolio();
  const [at, setAt] = useState<number | null>(null);
  const [range, setRange] = useState<Range>('24h');
  const [list, setList] = useState<(typeof LISTS)[number]['value']>('holdings');
  const share = useShareCard((s) => s.open);
  const wallet = useSession((s) => s.walletAddress);
  const sharePnl = () => {
    const p = portfolio.data;
    if (!p) return;
    const series = p.series[range];
    const change = (series.at(-1) ?? 0) - (series[0] ?? 0);
    share({ wallet: wallet ?? 'demo', token: null, title: 'Portfolio', pnlUsd: change, roi: change / (series[0] || 1), sub: `Last ${range}` });
  };

  return (
    <Screen refreshControl={<RefreshControl refreshing={portfolio.isRefetching} onRefresh={() => void portfolio.refetch()} tintColor={color.text.secondary} />}>
      <View style={styles.top}>
        <MirraMark size={30} />
        <Pressable hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel="Share PnL card" style={styles.iconBtn} onPress={sharePnl}>
          <Share2 size={18} color={color.text.secondary} strokeWidth={1.75} />
        </Pressable>
      </View>

      <QueryView query={portfolio} loading={<BalanceSkeleton />}>
        {(p) => {
          const series = p.series[range];
          // While the chart is scrubbed, the balance and change follow the marked point.
          const point = at !== null && at < series.length ? at : null;
          const value = point === null ? p.valueUsd : series[point]!;
          const change = (point === null ? (series.at(-1) ?? 0) : series[point]!) - (series[0] ?? 0);
          const pct = change / (series[0] || 1);
          const [whole, cents] = formatUsd(value).split('.');
          return (
            <Animated.View entering={motion.fadeIn} style={{ gap: space[2] }}>
              <Text style={styles.balance} accessibilityLabel={`Balance ${formatUsd(value)}`}>
                {whole}
                <Text style={[styles.balance, { color: color.text.disabled }]}>.{cents}</Text>
              </Text>
              <View style={styles.changeRow}>
                <PnlText variant="numberSm" value={change} />
                <Text variant="numberSm" tone={change >= 0 ? 'up' : 'down'}>
                  ({formatPct(Math.abs(pct), 2)})
                </Text>
                <Text variant="caption" tone="muted">
                  {range === 'all' ? 'all time' : range}
                </Text>
              </View>
              <LineChart data={series} height={150} onScrub={setAt} />
              <View style={{ alignItems: 'flex-end' }}>
                <Segmented value={range} options={RANGES} onChange={setRange} />
              </View>
            </Animated.View>
          );
        }}
      </QueryView>

      <TopTradesStrip />

      <View style={styles.listTabs}>
        <Segmented value={list} options={LISTS} onChange={setList} />
      </View>
      {list === 'holdings' ? <Holdings /> : list === 'trending' ? <Trending /> : <Watchlist />}
      <CoinGeckoCredit />
    </Screen>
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
      <Text variant="heading">Top trades on trending tokens</Text>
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

function TokenRow({ address, symbol, sub, value, pct, image }: { address: string; symbol: string; sub: string; value: string; pct: number | null; image?: string | null }) {
  return (
    <Tappable style={styles.row} bleed={space[3]} onPress={() => router.push({ pathname: '/token/[address]', params: { address } })} accessibilityRole="link" accessibilityLabel={`Open ${symbol}`}>
      <TokenBadge symbol={symbol} size={40} imageUrl={image} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{symbol}</Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text variant="numberSm">{value}</Text>
        {pct !== null ? (
          <Text variant="caption" tone={pct >= 0 ? 'up' : 'down'} style={{ fontVariant: ['tabular-nums'] }}>
            {pct >= 0 ? '▲' : '▼'} {formatPct(Math.abs(pct), Math.abs(pct) >= 1 ? 0 : 2)}
          </Text>
        ) : null}
      </View>
    </Tappable>
  );
}

function Holdings() {
  const portfolio = usePortfolio();
  return (
    <QueryView query={portfolio} loading={null} isEmpty={(p) => p.holdings.length === 0}>
      {(p) => (
        <View>
          {p.holdings.map((h) => (
            <TokenRow
              key={h.token.address}
              address={h.token.address}
              image={h.token.imageUrl}
              symbol={h.token.symbol}
              sub={`${Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(h.amount)} ${h.token.symbol}`}
              value={formatUsd(h.valueUsd)}
              pct={h.change24hPct}
            />
          ))}
        </View>
      )}
    </QueryView>
  );
}

function Trending() {
  const trending = useTrending();
  return (
    <QueryView query={trending} loading={null}>
      {(rows) => (
        <View>
          {rows.map((r) => (
            <TokenRow key={r.token.address} address={r.token.address} symbol={r.token.symbol} sub={r.token.name} image={r.token.imageUrl} value={r.priceUsd === null ? '—' : formatUsd(r.priceUsd)} pct={r.change24hPct} />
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
        icon={<Star color={color.text.secondary} size={24} strokeWidth={1.5} />}
        title="Nothing starred yet"
        body="Star a token to keep its price here."
        action={{ label: 'Browse tokens', onPress: () => router.push('/discover') }}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 40 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: color.bg.surface, alignItems: 'center', justifyContent: 'center' },
  balance: { fontFamily: 'Switzer-Light', fontSize: 48, lineHeight: 54, letterSpacing: -1.2, color: color.text.primary, fontVariant: ['tabular-nums'] },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginTop: -space[1] },
  listTabs: { marginTop: space[2], borderBottomWidth: 1, borderBottomColor: color.border.hairline, paddingBottom: space[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
});
