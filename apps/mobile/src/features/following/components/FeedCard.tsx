import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import { formatUsd, shortAddress, timeAgo } from '@/shared/lib/format';
import { color, motion, space } from '@/shared/theme';
import { Avatar, PnlText, Tappable, Text, TokenBadge } from '@/shared/ui';
import { useTradeDetail } from '@/features/token';
import type { FeedItem } from '../api';

// One trade: who and when, the trade size as the headline, then where their position stands now.
export function FeedCard({ item, index, name }: { item: FeedItem; index: number; name?: string | null }) {
  const who = name ?? shortAddress(item.wallet);
  const buy = item.side === 'buy';
  const p = item.position;
  const openWallet = () => router.push({ pathname: '/wallet/[address]', params: { address: item.wallet } });
  const detail = useTradeDetail((s) => s.open);
  const openToken = () => detail(item.wallet, item.token);

  return (
    <Animated.View entering={motion.enterUp(Math.min(index, 8))} style={styles.card}>
      <Tappable style={styles.head} onPress={openWallet} hoverColor={color.bg.raised} accessibilityRole="link" accessibilityLabel={`Open ${who}`}>
        <Avatar seed={item.wallet} size={22} />
        <Text variant="caption" numberOfLines={1} style={{ flex: 1 }}>
          {who}
        </Text>
        <Text variant="caption" tone="muted">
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
        <TokenBadge symbol={item.token.symbol} imageUrl={item.token.imageUrl} size={36} />
        <View style={{ flex: 1 }}>
          <Text variant="number" style={styles.amount}>
            {formatUsd(item.totalUsd, true)}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            <Text variant="caption" tone={buy ? 'up' : 'down'}>
              {buy ? 'Bought' : 'Sold'}
            </Text>
{' '}
            {item.token.symbol}
            {item.count && item.count > 1 ? ` in ${item.count} ${buy ? 'buys' : 'sells'}` : ''}
            {item.mcUsd ? ` at ${formatUsd(item.mcUsd, true)} MC` : ''}
          </Text>
        </View>
      </Tappable>

      {p ? (
        <View style={styles.foot}>
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>
            {p.open ? `Holding ${formatUsd(p.valueUsd, true)}` : 'Position closed'}
          </Text>
          <PnlText variant="caption" value={p.pnlUsd} />
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.bg.surface },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4], paddingTop: space[3], paddingBottom: space[1] },
  body: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  amount: { fontSize: 24, lineHeight: 30 },
  foot: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space[4], paddingVertical: space[3], borderTopWidth: 2, borderTopColor: color.bg.base },
});
