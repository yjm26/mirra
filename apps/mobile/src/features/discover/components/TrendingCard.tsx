import { StyleSheet, View } from 'react-native';
import { Brain } from 'lucide-react-native';
import { formatCount, formatPct, formatSignedPct, formatUsd } from '@/shared/lib/format';
import { color, space, radius } from '@/shared/theme';
import { Tappable, Text, TokenBadge } from '@/shared/ui';
import type { RichToken } from '../api';

const ago = (ms: number) => {
  const h = (Date.now() - ms) / 3_600_000;
  return h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : h < 48 ? `${Math.round(h)}h` : h < 24 * 60 ? `${Math.round(h / 24)}d` : `${Math.round(h / 24 / 30)}mo`;
};

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'up' | 'down' }) {
  return (
    <View style={styles.stat}>
      <Text variant="caption" tone="muted" style={{ fontSize: 11 }}>
        {label}
      </Text>
      <Text variant="numberSm" tone={tone} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

// One trending coin: who is buying (mindshare) on top, market numbers underneath.
export function TrendingCard({ t, window, onPress }: { t: RichToken; window: string; onPress: () => void }) {
  const change = t.win.changePct;
  const buyers = t.win.tx?.buyers ?? 0;
  const tx = t.win.tx ?? t.tx24;
  const vol = t.win.volumeUsd ?? t.volume24hUsd;
  return (
    <Tappable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Open ${t.token.name}`} style={styles.card} hoverColor={color.bg.raised}>
      <View style={styles.top}>
        <TokenBadge symbol={t.token.symbol} imageUrl={t.token.imageUrl} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.nameRow}>
            <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
              {t.token.symbol}
            </Text>
            {t.searchRank ? (
              <Text variant="caption" tone="secondary" style={styles.searched} accessibilityLabel={`Number ${t.searchRank} most searched on CoinGecko`}>
                #{t.searchRank} searched
              </Text>
            ) : null}
          </View>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {t.token.name}
            {t.poolCreatedAt ? ` · ${ago(t.poolCreatedAt)}` : ''}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text variant="numberSm">{t.fdvUsd !== null ? `${formatUsd(t.fdvUsd, true)} ${t.capIsFdv ? 'FDV' : 'MC'}` : '–'}</Text>
          {change !== null ? (
            <Text variant="caption" tone={change >= 0 ? 'up' : 'down'}>
              {formatSignedPct(change)}
            </Text>
          ) : null}
        </View>
      </View>

      {t.mindsharePct !== null ? (
        <View style={styles.mind} accessibilityLabel={`Mindshare ${formatPct(t.mindsharePct)}, ${buyers} wallets bought in ${window}`}>
          <Brain size={14} color={color.text.secondary} strokeWidth={1.75} />
          <Text variant="numberSm" style={{ width: 40 }}>
            {formatPct(t.mindsharePct)}
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.max(2, t.mindsharePct * 100)}%` }]} />
          </View>
          <Text variant="caption" tone="muted">
            {formatCount(buyers)} buyers
          </Text>
        </View>
      ) : null}

      <View style={styles.stats}>
        <Stat label="Holders" value={t.holders !== null ? formatCount(t.holders) : '–'} />
        <Stat label="Smart" value={t.smartWallets !== null ? String(t.smartWallets) : '…'} />
        <Stat label="Fresh" value={t.freshPct !== null ? formatPct(t.freshPct) : '…'} />
        <Stat label="Liquidity" value={t.liquidityUsd !== null ? formatUsd(t.liquidityUsd, true) : '–'} />
      </View>
      <View style={styles.stats}>
        <Stat label="Volume" value={vol !== null ? formatUsd(vol, true) : '–'} />
        <Stat label="Buys" tone="up" value={tx ? formatCount(tx.buys) : '–'} />
        <Stat label="Sells" tone="down" value={tx ? formatCount(tx.sells) : '–'} />
        <Stat label="Top 10" value={t.top10Pct !== null ? `${t.top10Pct.toFixed(1)}%` : '–'} />
      </View>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.bg.surface, padding: space[4], gap: space[3], borderRadius: radius.lg, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  searched: { backgroundColor: color.bg.raised, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.sm, overflow: 'hidden' },
  mind: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  track: { flex: 1, height: 4, backgroundColor: color.border.hairline },
  fill: { height: 4, backgroundColor: color.text.primary },
  stats: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: color.border.hairline, paddingTop: space[3] },
  stat: { flex: 1, gap: 2 },
});
