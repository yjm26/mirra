import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import { Bell, Share2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useCoinSheet, useShareCard, useTradeSheet } from '@/features/token';
import { useBalance, useTokenInfo } from '@/features/token/api';
import type { TokenRef } from '@mirra/core';
import { useSession } from '@/features/session';
import { feedQuery } from '@/features/following/api';
import { periodTradersQuery } from '@/features/leaderboard/api';
import { queryClient } from '@/shared/lib/queryClient';
import Svg, { Path } from 'react-native-svg';
import { CoinGeckoCredit, EmptyState, ListSkeleton, MirraMark, QueryView, Screen, Skeleton, Tappable, Text, TokenBadge, usePullRefresh } from '@/shared/ui';
import { formatCount, formatPct, formatSignedUsd, formatUsd } from '@/shared/lib/format';
import { color, fontFamily, hitSlop, motion, radius, space } from '@/shared/theme';
import { useTrendingTokens, type Duration } from '@/features/discover/api';
import { useMarket, useTopTrades, type MarketRow } from '../api';
import { useWalletProfile } from '@/features/wallet-profile';
import { TopTradeCard } from './TopTradeCard';

const LISTS = [
  { value: 'memes', label: 'Trending' },
  { value: 'stocks', label: 'xStocks' },
  { value: 'watchlist', label: 'Watchlist' },
] as const;
type ListTab = (typeof LISTS)[number]['value'];

const WINDOWS: readonly { value: Duration; label: string }[] = [
  { value: '24h', label: '24h' },
  { value: '6h', label: '6h' },
  { value: '1h', label: '1h' },
  { value: '5m', label: '5m' },
];

export function HomeScreen() {
  const [list, setList] = useState<ListTab>('memes');
  const [win, setWin] = useState<Duration>('24h');
  const share = useShareCard((s) => s.open);
  const wallet = useSession((s) => s.walletAddress);
  const followed = useSession((s) => s.followed);
  const hasPriceAlert = useSession((s) => (s.priceAlerts ?? []).some((a) => !a.triggered));
  const mine = useWalletProfile(wallet ?? '');
  const refresh = usePullRefresh([['wallet'], ['trending'], ['top-trades'], ['markets']]);

  // Warm Leaderboard and Feed caches shortly after Home renders so tab switches feel instant.
  useEffect(() => {
    const id = setTimeout(() => {
      void queryClient.prefetchQuery(periodTradersQuery('7d'));
      void queryClient.prefetchQuery(feedQuery('for_you', followed));
    }, 600);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const username = useSession((s) => s.username);
  const sharePnl = () => {
    const st = wallet ? (mine.data?.stats['7d'] ?? mine.data?.stats['30d']) : undefined;
    if (!wallet || !st) return router.push('/connect');
    share({ wallet, token: null, title: username ? `@${username}` : undefined, pnlUsd: st.realizedUsd, roi: st.roi, sub: 'Realized · 7d', range: mine.data?.stats['7d'] ? '7d' : '30d' });
  };

  return (
    <Screen refreshControl={refresh}>
      {/* Brand bar */}
      <View style={styles.top}>
        <MirraMark size={28} />
        <View style={styles.topRight}>
          <Pressable hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel="Alerts" style={styles.iconBtn} onPress={() => router.push('/alerts')}>
            <Bell size={18} color={color.text.secondary} strokeWidth={1.75} />
            {hasPriceAlert ? <View style={styles.bellDot} /> : null}
          </Pressable>
          <Pressable hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel="Share PnL card" style={styles.iconBtn} onPress={sharePnl}>
            <Share2 size={18} color={color.text.secondary} strokeWidth={1.75} />
          </Pressable>
        </View>
      </View>

      {/* Compact single-row balance + primary CTA */}
      <BalanceRow wallet={wallet} onShare={sharePnl} />

      <SeekerCard wallet={wallet} />

      {/* Compact Weekly Top Trades strip */}
      <TopTradesStrip />

      {/* Left-aligned editorial section tabs + compact timeframe switcher on the right */}
      <View style={styles.tabsRow}>
        <View style={styles.tabsLeft}>
          {LISTS.map((tab) => {
            const on = list === tab.value;
            return (
              <Pressable
                key={tab.value}
                onPress={() => {
                  if (on) return;
                  Haptics.selectionAsync().catch(() => {});
                  setList(tab.value);
                }}
                style={styles.tabItem}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </View>
        {list === 'memes' ? (
          <View style={styles.winRow}>
            {WINDOWS.map((w) => {
              const on = win === w.value;
              return (
                <Pressable
                  key={w.value}
                  onPress={() => {
                    if (on) return;
                    Haptics.selectionAsync().catch(() => {});
                    setWin(w.value);
                  }}
                  style={[styles.winBtn, on && styles.winBtnOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.winText, on && styles.winTextOn]}>{w.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      {/* Full-bleed token list directly on obsidian canvas */}
      {list === 'memes' ? <Memes duration={win} /> : list === 'stocks' ? <Stocks /> : <Watchlist />}
      <CoinGeckoCredit />
    </Screen>
  );
}

// Single-row portfolio balance on the left, high-craft CTA on the right.
function BalanceRow({ wallet, onShare }: { wallet: string | null; onShare: () => void }) {
  const q = useWalletProfile(wallet ?? '');

  if (!wallet) {
    return (
      <View style={styles.balanceRow}>
        <View style={styles.balanceLeft}>
          <Text style={styles.balance} accessibilityLabel="Balance $0.00">
            $0<Text style={styles.balanceCents}>.00</Text>
          </Text>
          <Text variant="caption" tone="muted" style={styles.pnlSub}>
            -- 24h
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            router.push('/connect');
          }}
        >
          <Text style={styles.ctaText}>Connect</Text>
        </Pressable>
      </View>
    );
  }

  if (q.isPending) {
    return (
      <View style={styles.balanceRow}>
        <View style={{ gap: 6 }}>
          <Skeleton width={140} height={36} />
          <Skeleton width={90} height={14} />
        </View>
        <Skeleton width={116} height={44} />
      </View>
    );
  }

  const p = q.data;
  const st = p?.stats['24h'] ?? p?.stats['7d'];
  const [whole, cents = '00'] = (p?.portfolioUsd ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).split('.');
  const pnl = st?.realizedUsd ?? 0;

  return (
    <View style={styles.balanceRow}>
      <View style={styles.balanceLeft}>
        <Text style={styles.balance} accessibilityLabel={`Balance $${whole}.${cents}`}>
          ${whole}
          <Text style={styles.balanceCents}>.{cents}</Text>
        </Text>
        <View style={styles.pnlRow}>
          <Text
            variant="caption"
            style={[
              styles.pnlVal,
              { color: pnl > 0 ? color.pnl.up : pnl < 0 ? color.pnl.down : color.text.muted },
            ]}
          >
            {pnl === 0 ? '--' : formatSignedUsd(pnl, Math.abs(pnl) >= 10_000)}
          </Text>
          <Text variant="caption" tone="muted" style={styles.pnlSub}>
            24h
          </Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          onShare();
        }}
      >
        <Text style={styles.ctaText}>Share PnL</Text>
      </Pressable>
    </View>
  );
}

const SKR = 'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3';

// Seeker's own token: CoinGecko price, your balance, one-tap buy.
function SeekerCard({ wallet }: { wallet: string | null }) {
  const q = useTokenInfo(SKR);
  const bal = useBalance(wallet, SKR);
  const buy = useTradeSheet((s) => s.open);
  const d = q.data;
  if (!d) return null;
  const qty = bal.data?.qty ?? 0;
  const sub = qty > 0 && d.priceUsd != null ? `You hold ${formatCount(qty)} · ${formatUsd(qty * d.priceUsd, true)}` : 'Seeker token';
  return (
    <Tappable style={styles.skr} hoverColor={color.bg.raised} onPress={() => openToken(SKR, d.token)} accessibilityRole="link" accessibilityLabel="Open SKR">
      <TokenBadge symbol="SKR" size={36} imageUrl={d.token.imageUrl} />
      <View style={styles.rowMid}>
        <Text style={styles.rowSym}>SKR</Text>
        <Text variant="caption" tone="muted" numberOfLines={1} style={styles.rowSub}>
          {sub}
        </Text>
      </View>
      <View style={styles.skrRight}>
        <Text style={styles.rowVal}>{d.priceUsd != null ? formatUsd(d.priceUsd) : '—'}</Text>
        {d.change24hPct != null ? <Text style={[styles.rowPct, { color: d.change24hPct >= 0 ? color.pnl.up : color.pnl.down }]}>{changeText(d.change24hPct)}</Text> : null}
      </View>
      <Pressable
        hitSlop={hitSlop}
        accessibilityRole="button"
        accessibilityLabel="Buy SKR"
        style={({ pressed }) => [styles.skrBuy, pressed && styles.ctaPressed]}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          buy(d.token, 'buy', d.priceUsd);
        }}
      >
        <Text style={styles.skrBuyText}>Buy</Text>
      </Pressable>
    </Tappable>
  );
}

function TopTradesStrip() {
  const trades = useTopTrades();
  if (!trades.data?.length) return null;
  return (
    <View style={styles.tradesBlock}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Top trades · 24h</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: space[2] + 2, paddingRight: space[5] }}
        style={{ marginRight: -space[5] }}
      >
        {trades.data.map((t, i) => (
          <Animated.View key={t.id} entering={motion.enterUp(i)}>
            <TopTradeCard t={t} />
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

function Spark({ data }: { data: number[] }) {
  if (data.length < 2) return <View style={{ width: 48 }} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const d = data
    .map((v, i) => `${i ? 'L' : 'M'}${((i / (data.length - 1)) * 48).toFixed(1)} ${(2 + (1 - (v - min) / (max - min || 1)) * 18).toFixed(1)}`)
    .join(' ');
  return (
    <Svg width={48} height={22}>
      <Path d={d} stroke={(data.at(-1) ?? 0) >= (data[0] ?? 0) ? color.pnl.up : color.pnl.down} strokeWidth={1.6} fill="none" strokeLinejoin="round" />
    </Svg>
  );
}

const changeText = (pct: number) => `${pct >= 0 ? '▲' : '▼'} ${formatPct(Math.abs(pct), Math.abs(pct) >= 1 ? 0 : 2)}`;

// Full-bleed row directly on the canvas — no enclosing box, no divider clutter, pure crisp delta text.
function TokenRow({
  symbol,
  sub,
  value,
  pct,
  image,
  spark,
  onPress,
}: {
  symbol: string;
  sub: string;
  value: string;
  pct: number | null;
  image?: string | null;
  spark?: number[];
  onPress: () => void;
}) {
  return (
    <Tappable
      style={styles.row}
      bleed={space[3]}
      hoverColor={color.bg.surface}
      onPress={onPress}
      accessibilityRole="link"
      accessibilityLabel={`Open ${symbol}`}
    >
      <TokenBadge symbol={symbol} size={42} imageUrl={image} />
      <View style={styles.rowMid}>
        <Text style={styles.rowSym} numberOfLines={1}>
          {symbol}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1} style={styles.rowSub}>
          {sub}
        </Text>
      </View>
      {spark ? <Spark data={spark} /> : null}
      <View style={styles.rowRight}>
        <Text style={styles.rowVal}>{value}</Text>
        {pct !== null ? (
          <Text style={[styles.rowPct, { color: pct >= 0 ? color.pnl.up : color.pnl.down }]}>
            {changeText(pct)}
          </Text>
        ) : null}
      </View>
    </Tappable>
  );
}

const openToken = (address: string, seed?: TokenRef | null) => useCoinSheet.getState().open(address, seed);

function Memes({ duration }: { duration: Duration }) {
  const q = useTrendingTokens(duration);
  return (
    <QueryView query={q} loading={<ListSkeleton count={6} />}>
      {(rows) => (
        <View style={styles.list}>
          {rows.slice(0, 15).map((r) => {
            const mc = r.fdvUsd !== null ? `${formatUsd(r.fdvUsd, true)} ${r.capIsFdv ? 'FDV' : 'MC'}` : r.token.name;
            const delta = duration === '24h' ? r.change24hPct : (r.win.changePct ?? r.change24hPct);
            const headline = r.priceUsd !== null ? formatUsd(r.priceUsd) : mc;
            const subtitle = r.priceUsd !== null ? mc : r.mindsharePct !== null ? `${formatPct(r.mindsharePct)} mindshare` : r.token.name;
            return (
              <TokenRow
                key={r.token.address}
                symbol={r.token.symbol}
                image={r.token.imageUrl}
                sub={subtitle}
                value={headline}
                pct={delta}
                onPress={() => openToken(r.token.address, r.token)}
              />
            );
          })}
          <Tappable style={styles.more} accessibilityRole="link" onPress={() => router.push('/discover')}>
            <Text variant="bodyStrong" tone="secondary">
              Explore all trending ›
            </Text>
          </Tappable>
        </View>
      )}
    </QueryView>
  );
}

function Stocks() {
  const q = useMarket();
  const open = (r: MarketRow) => r.mint && openToken(r.mint, { address: r.mint, symbol: r.symbol, name: r.name, imageUrl: r.imageUrl });
  return (
    <QueryView query={q} loading={<ListSkeleton count={5} />} isEmpty={(d) => d.length === 0}>
      {(rows) => (
        <View style={styles.list}>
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

function WatchlistRow({ token }: { token: TokenRef }) {
  const q = useTokenInfo(token.address);
  const d = q.data;
  const mc = d?.fdvUsd != null ? `${formatUsd(d.fdvUsd, true)} ${d.capIsFdv ? 'FDV' : 'MC'}` : token.name;
  const headline = d?.priceUsd != null ? formatUsd(d.priceUsd) : '—';
  return (
    <TokenRow
      symbol={token.symbol}
      image={d?.token.imageUrl ?? token.imageUrl}
      sub={mc}
      value={headline}
      pct={d?.change24hPct ?? null}
      onPress={() => openToken(token.address)}
    />
  );
}

function Watchlist() {
  const list = useSession((s) => s.watchlist ?? []);
  if (list.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <EmptyState
          icon="star"
          title="Watchlist is empty"
          body="Add tokens to watch their price and smart-money moves here."
          action={{ label: 'Browse tokens', onPress: () => router.push('/discover') }}
        />
      </View>
    );
  }
  return (
    <View style={styles.list}>
      {list.map((t) => (
        <WatchlistRow key={t.address} token={t} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 36 },
  topRight: { flexDirection: 'row', gap: space[2] },
  iconBtn: {
    width: 36,
    height: 36,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  bellDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: color.text.primary,
  },

  balanceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space[1] },
  balanceLeft: { gap: 2 },
  balance: {
    fontFamily: fontFamily.display,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.2,
    color: color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  balanceCents: {
    fontFamily: fontFamily.display,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.2,
    color: color.text.muted,
    fontVariant: ['tabular-nums'],
  },
  pnlRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pnlVal: { fontFamily: fontFamily.medium, fontSize: 13, fontVariant: ['tabular-nums'] },
  pnlSub: { fontSize: 13 },
  cta: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: radius.pill,
    backgroundColor: color.accent.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaPressed: { opacity: 0.84, transform: [{ scale: 0.97 }] },
  ctaText: { fontFamily: fontFamily.display, fontSize: 14, color: color.accent.on, letterSpacing: -0.2 },

  skr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[3],
    borderRadius: radius.lg,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  skrRight: { alignItems: 'flex-end', gap: 3 },
  skrBuy: { height: 32, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: color.accent.fill, alignItems: 'center', justifyContent: 'center' },
  skrBuyText: { fontFamily: fontFamily.display, fontSize: 13, color: color.accent.on },

  tradesBlock: { gap: space[2] + 2, marginTop: space[1] },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontFamily: fontFamily.display, fontSize: 15, color: color.text.secondary, letterSpacing: -0.2 },

  tabsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    marginTop: space[2],
  },
  tabsLeft: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  tabItem: { paddingVertical: 4 },
  tabText: { fontSize: 16, fontFamily: fontFamily.medium, color: color.text.muted, letterSpacing: -0.3 },
  tabTextOn: { fontFamily: fontFamily.display, color: color.text.primary },

  winRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.bg.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: 2,
  },
  winBtn: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill },
  winBtnOn: { backgroundColor: color.bg.raised },
  winText: { fontFamily: fontFamily.medium, fontSize: 11, color: color.text.muted },
  winTextOn: { color: color.text.primary },

  list: { gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  rowMid: { flex: 1, gap: 2, minWidth: 0 },
  rowSym: { fontFamily: fontFamily.display, fontSize: 16, lineHeight: 20, color: color.text.primary, letterSpacing: -0.2 },
  rowSub: { fontSize: 13, lineHeight: 17 },
  rowRight: { alignItems: 'flex-end', gap: 3, minWidth: 88 },
  rowVal: { fontFamily: fontFamily.display, fontSize: 16, lineHeight: 20, color: color.text.primary, fontVariant: ['tabular-nums'] },
  rowPct: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },

  more: { paddingVertical: space[4], alignItems: 'center' },
  emptyWrap: { paddingVertical: space[6] },
});
