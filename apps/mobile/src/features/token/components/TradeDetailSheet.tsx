import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { TrackButton, useSession } from '@/features/session';
import { formatCount, formatSignedPct, formatUsd, shortAddress, timeAgo } from '@/shared/lib/format';
import { color, space, surface, radius } from '@/shared/theme';
import { CoinGeckoCredit, Avatar, ErrorState, PnlText, Sheet, Skeleton, Tappable, Text, TokenBadge } from '@/shared/ui';
import { useWalletToken } from '../api';
import { useShareCard, useTradeDetail } from '../store';
import { PriceChart } from './PriceChart';
import { TRADE_BAR_SPACE, TradeBar } from './TradeBar';
import { prefetchWallet } from '@/features/wallet-profile/open';
import { useWalletLabel } from '@/features/tracker/store';

// One wallet's trade on one token: who, the chart with their entry, the position, every trade.
// Trades shown before the list is opened.
const FOLDED = 3;

export function TradeDetailSheet() {
  const { wallet: target, token: targetToken, close } = useTradeDetail();
  const [shown, setShown] = useState({ wallet: target, token: targetToken });
  useEffect(() => {
    if (target) setShown({ wallet: target, token: targetToken });
  }, [target, targetToken]);

  return (
    <Sheet open={!!target} onClose={close} label="Trade details" tall>
      {shown.wallet && shown.token ? <Body key={shown.wallet + shown.token.address} wallet={shown.wallet} mint={shown.token.address} onLeave={close} /> : null}
    </Sheet>
  );
}

function Body({ wallet, mint, onLeave }: { wallet: string; mint: string; onLeave: () => void }) {
  const q = useWalletToken(wallet, mint);
  const walletLabel = useWalletLabel(wallet);
  const [showAll, setShowAll] = useState(false);
  const share = useShareCard((s) => s.open);
  // PnL cards are only for your own trades.
  const mine = useSession((s) => s.walletAddress) === wallet;
  const d = q.data;
  const p = d?.position;
  const go = (href: Parameters<typeof router.push>[0]) => {
    onLeave();
    router.push(href);
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: TRADE_BAR_SPACE + space[6] }]}>
        <View style={styles.row}>
          <Tappable style={[styles.row, { flex: 1 }]} accessibilityRole="link" accessibilityLabel="Open wallet" onPress={() => (prefetchWallet(wallet), go({ pathname: '/wallet/[address]', params: { address: wallet } }))}>
            <Avatar seed={wallet} size={32} />
            <Text variant="bodyStrong" numberOfLines={1}>{walletLabel ?? shortAddress(wallet)}</Text>
          </Tappable>
          <TrackButton address={wallet} />
        </View>

        {d ? (
          <Tappable style={styles.row} accessibilityRole="link" accessibilityLabel={`Open ${d.token.symbol}`} onPress={() => go({ pathname: '/token/[address]', params: { address: mint } })}>
            <TokenBadge symbol={d.token.symbol} imageUrl={d.token.imageUrl} size={40} />
            <View style={{ flex: 1 }}>
              <Text variant="title" numberOfLines={1}>
                {d.token.symbol}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {d.token.name}
              </Text>
            </View>
          </Tappable>
        ) : (
          <Skeleton height={40} width={180} />
        )}

        <PriceChart address={mint} priceUsd={d?.priceUsd ?? null} avgEntryUsd={p?.avgEntryUsd} compact />

        {q.isError ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !d ? (
          <Skeleton height={150} />
        ) : p ? (
          <View style={surface.card}>
            <View style={styles.posTop}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="number" style={styles.big}>
                  {p.open ? formatUsd(p.valueUsd) : 'Closed'}
                </Text>
                <Text variant="caption" tone="muted">
                  {p.open ? `${formatCount(p.qty)} ${d.token.symbol}` : 'No tokens left'}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <PnlText variant="number" value={p.pnlUsd} style={styles.big} />
                {p.roi !== null ? (
                  <Text variant="caption" tone={p.roi >= 0 ? 'up' : 'down'}>
                    {formatSignedPct(p.roi)}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.posFoot}>
              <Text variant="caption" tone="muted">
                Invested <Text variant="caption">{formatUsd(p.investedUsd)}</Text>
              </Text>
              <Text variant="caption" tone="muted">
                Avg. entry <Text variant="caption">{p.avgEntryUsd ? formatUsd(p.avgEntryUsd) : '—'}</Text>
              </Text>
            </View>
            {mine ? (
              <Tappable
                style={styles.share}
                hoverColor={color.bg.raised}
                accessibilityRole="button"
                onPress={() => {
                  onLeave();
                  setTimeout(
                    () => share({ wallet, token: d.token, pnlUsd: p.pnlUsd, roi: p.roi, sub: `Invested ${formatUsd(p.investedUsd)} · ${p.open ? 'still holding' : 'closed'}` }),
                    260,
                  );
                }}
              >
                <Text variant="bodyStrong">Share PnL card</Text>
              </Tappable>
            ) : null}
          </View>
        ) : (
          <Text tone="muted">No trades in 30 days.</Text>
        )}

        {d && d.trades.length > 0 ? (
          <View style={{ gap: space[2] }}>
            <Tappable style={styles.fold} accessibilityRole="button" accessibilityState={{ expanded: showAll }} onPress={() => setShowAll((v) => !v)}>
              <Text variant="label" tone="muted">
                {d.trades.length} {d.trades.length === 1 ? 'TRADE' : 'TRADES'}
              </Text>
              {d.trades.length > FOLDED ? (showAll ? <ChevronUp size={16} color={color.text.muted} /> : <ChevronDown size={16} color={color.text.muted} />) : null}
            </Tappable>
            <View style={styles.trades}>
              {(showAll ? d.trades : d.trades.slice(0, FOLDED)).map((t, i) => (
                <View key={t.id + t.side} style={[styles.trade, i > 0 && styles.tradeLine]}>
                  <Text variant="caption" tone={t.side === 'buy' ? 'up' : 'down'} style={{ width: 44 }}>
                    {t.side === 'buy' ? 'Buy' : 'Sell'}
                  </Text>
                  <Text variant="numberSm" style={{ flex: 1 }}>
                    {formatUsd(t.usd)}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {t.mcUsd ? `${formatUsd(t.mcUsd, true)} MC · ` : ''}
                    {timeAgo(t.at)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
        <CoinGeckoCredit />
      </ScrollView>
      {d ? <TradeBar token={d.token} priceUsd={d.priceUsd} onBeforeOpen={onLeave} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fold: { flexDirection: 'row', alignItems: 'center', gap: space[1], alignSelf: 'flex-start', paddingVertical: space[1] },
  content: { paddingHorizontal: space[5], gap: space[5] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  big: { fontSize: 26, lineHeight: 32 },
  posTop: { flexDirection: 'row', padding: space[4], gap: space[3] },
  posFoot: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space[4], paddingVertical: space[3], borderTopWidth: 2, borderTopColor: color.bg.base },
  share: { alignItems: 'center', paddingVertical: space[3], borderTopWidth: 2, borderTopColor: color.bg.base },
  trades: { backgroundColor: color.bg.surface, borderRadius: radius.lg, overflow: 'hidden' },
  trade: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  tradeLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border.hairline, marginLeft: space[4], paddingLeft: 0 },
});
