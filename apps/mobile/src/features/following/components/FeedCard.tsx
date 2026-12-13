import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { formatUsd, shortAddress, timeAgo } from '@/shared/lib/format';
import { color, fontFamily, motion, radius, space } from '@/shared/theme';
import { Avatar, PnlText, Tappable, Text, TokenBadge } from '@/shared/ui';
import { useTradeDetail, useTradeSheet } from '@/features/token';
import { useTracker, useWalletLabel } from '@/features/tracker/store';
import type { FeedItem } from '../api';
import { openWallet } from '@/features/wallet-profile/open';

// Mirra trade card: clean dark surface, bold trade amount, crisp buy/sell delta, platinum quick Buy.
export function FeedCard({ item, index, name }: { item: FeedItem; index: number; name?: string | null }) {
  const label = useWalletLabel(item.wallet);
  const copyRule = useTracker((s) => s.rules[item.wallet]);
  const who = name ?? label ?? shortAddress(item.wallet);
  const buy = item.side === 'buy';
  const p = item.position;
  const openTrader = () => openWallet(item.wallet);
  const detail = useTradeDetail((s) => s.open);
  const openToken = () => detail(item.wallet, item.token);
  const trade = useTradeSheet((s) => s.open);
  const buyNow = () => {
    Haptics.selectionAsync().catch(() => {});
    const isCopying = !!copyRule?.on;
    trade(
      item.token,
      'buy',
      null,
      undefined,
      buy && (item.mcUsd || isCopying)
        ? {
            who,
            mcUsd: item.mcUsd ?? 0,
            ...(isCopying ? { copyOf: item.wallet, maxLate: copyRule.maxLate } : {}),
          }
        : undefined,
    );
  };

  return (
    <Animated.View entering={motion.enterUp(Math.min(index, 8))} style={styles.card}>
      <Tappable
        style={styles.head}
        onPress={openTrader}
        hoverColor={color.bg.raised}
        accessibilityRole="link"
        accessibilityLabel={`Open ${who}`}
      >
        <Avatar seed={item.wallet} size={22} />
        <Text style={styles.who} numberOfLines={1}>
          {who}
        </Text>
        <Text variant="caption" tone="muted" style={styles.time}>
          {timeAgo(item.at).replace(' ago', '')}
        </Text>
      </Tappable>

      <Tappable
        style={styles.body}
        onPress={openToken}
        hoverColor={color.bg.raised}
        accessibilityRole="button"
        accessibilityLabel={`${who} ${buy ? 'bought' : 'sold'} ${formatUsd(item.totalUsd)} of ${item.token.symbol}${item.count && item.count > 1 ? ` in ${item.count} ${buy ? 'buys' : 'sells'}` : ''}`}
      >
        <TokenBadge symbol={item.token.symbol} imageUrl={item.token.imageUrl} size={42} />
        <View style={styles.bodyMid}>
          <Text style={styles.amount}>{formatUsd(item.totalUsd, true)}</Text>
          <Text variant="caption" tone="muted" numberOfLines={1} style={styles.desc}>
            <Text style={[styles.side, { color: buy ? color.pnl.up : color.pnl.down }]}>
              {buy ? 'Bought' : 'Sold'}
            </Text>
            {' '}
            <Text style={styles.sym}>{item.token.symbol}</Text>
            {item.count && item.count > 1 ? ` · ${item.count}x` : ''}
            {item.mcUsd ? ` at ${formatUsd(item.mcUsd, true)} MC` : ''}
          </Text>
        </View>
      </Tappable>

      <View style={styles.foot}>
        {p ? (
          <View style={styles.posRow}>
            <Text variant="caption" tone="muted" style={styles.posLabel}>
              {p.open ? `Holding ${formatUsd(p.valueUsd, true)}` : 'Closed'}
            </Text>
            <PnlText variant="caption" value={p.pnlUsd} style={styles.posPnl} />
          </View>
        ) : null}
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={buyNow}
          style={({ pressed }) => [styles.buy, pressed && styles.buyPressed]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={`Buy ${item.token.symbol}`}
        >
          <Text style={styles.buyText}>Buy</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: space[1],
  },
  who: { flex: 1, fontFamily: fontFamily.medium, fontSize: 13, color: color.text.primary },
  time: { fontSize: 12 },
  body: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  bodyMid: { flex: 1, gap: 2, minWidth: 0 },
  amount: {
    fontFamily: fontFamily.display,
    fontSize: 24,
    lineHeight: 28,
    letterSpacing: -0.7,
    color: color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  desc: { fontSize: 13, lineHeight: 18 },
  side: { fontFamily: fontFamily.medium, fontSize: 13 },
  sym: { fontFamily: fontFamily.medium, fontSize: 13, color: color.text.primary },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[4],
    paddingVertical: space[2] + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border.hairline,
  },
  posRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  posLabel: { fontSize: 12 },
  posPnl: { fontFamily: fontFamily.display, fontSize: 12, fontVariant: ['tabular-nums'] },
  buy: {
    minHeight: 30,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: color.accent.fill,
    borderRadius: radius.pill,
  },
  buyPressed: { opacity: 0.84, transform: [{ scale: 0.96 }] },
  buyText: { fontFamily: fontFamily.display, fontSize: 12, color: color.accent.on },
});
