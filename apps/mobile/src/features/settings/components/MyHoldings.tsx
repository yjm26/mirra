import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useWalletProfile } from '@/features/wallet-profile';
import { formatCount, formatUsd } from '@/shared/lib/format';
import { space } from '@/shared/theme';
import { Card, ListSkeleton, QueryView, Tappable, Text, TokenBadge } from '@/shared/ui';

// The connected wallet's tokens, priced: Helius balances, CoinGecko prices.
export function MyHoldings({ wallet }: { wallet: string }) {
  const q = useWalletProfile(wallet);
  return (
    <Card>
      <Text variant="label" tone="muted">
        HOLDINGS
      </Text>
      <QueryView query={q} loading={<ListSkeleton count={3} />}>
        {(p) => (
          <View>
            <Text variant="heading">{formatUsd(p.portfolioUsd)}</Text>
            {p.sol !== null ? (
              <Row symbol="SOL" image={null} sub={`${formatCount(p.sol)} SOL`} value={p.solUsd !== null ? formatUsd(p.solUsd) : '—'} onPress={() => router.push({ pathname: '/token/[address]', params: { address: 'So11111111111111111111111111111111111111112' } })} />
            ) : null}
            {p.holdings.map((h) => (
              <Row
                key={h.token.address}
                symbol={h.token.symbol}
                image={h.token.imageUrl}
                sub={`${formatCount(h.amount)} ${h.token.symbol}`}
                value={formatUsd(h.valueUsd)}
                onPress={() => router.push({ pathname: '/token/[address]', params: { address: h.token.address } })}
              />
            ))}
            {p.holdings.length === 0 && !p.sol ? (
              <Text tone="muted">No tokens in this wallet yet.</Text>
            ) : null}
            <Tappable style={styles.more} accessibilityRole="link" onPress={() => router.push({ pathname: '/wallet/[address]', params: { address: wallet } })}>
              <Text variant="bodyStrong">Full profile and PnL ›</Text>
            </Tappable>
          </View>
        )}
      </QueryView>
    </Card>
  );
}

function Row({ symbol, image, sub, value, onPress }: { symbol: string; image: string | null; sub: string; value: string; onPress: () => void }) {
  return (
    <Tappable style={styles.row} bleed={space[3]} onPress={onPress} accessibilityRole="link" accessibilityLabel={`Open ${symbol}`}>
      <TokenBadge symbol={symbol} size={36} imageUrl={image} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {symbol}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <Text variant="numberSm">{value}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[2] },
  more: { paddingTop: space[3] },
});
