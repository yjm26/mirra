import { StyleSheet, View } from 'react-native';
import type { TopTrade } from '@/shared/lib/mock';
import { formatUsd } from '@/shared/lib/format';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Avatar, PnlText, Tappable, Text, TokenBadge } from '@/shared/ui';
import { openWallet } from '@/features/wallet-profile/open';

// Mirra's Numbers-First trade card: crisp PnL headline, token identity top-right, trader line below.
export function TopTradeCard({ t }: { t: TopTrade }) {
  return (
    <Tappable
      onPress={() => openWallet(t.traderAddress)}
      accessibilityRole="button"
      accessibilityLabel={`${t.trader} made ${formatUsd(t.pnlUsd)} on ${t.token.symbol}`}
      style={styles.base}
      hoverColor={color.bg.raised}
    >
      <View style={styles.topRow}>
        <View style={styles.tokenPill}>
          <TokenBadge symbol={t.token.symbol} imageUrl={t.token.imageUrl} size={18} />
          <Text style={styles.sym} numberOfLines={1}>
            {t.token.symbol}
          </Text>
        </View>
        <Text style={styles.state}>{t.open ? 'Open' : 'Closed'}</Text>
      </View>

      <PnlText
        variant="number"
        value={t.pnlUsd}
        compact={Math.abs(t.pnlUsd) >= 100_000}
        numberOfLines={1}
        style={styles.pnl}
      />

      <View style={styles.foot}>
        <Avatar seed={t.traderAddress} size={16} />
        <Text variant="caption" tone="muted" numberOfLines={1} style={styles.trader}>
          {t.trader}
        </Text>
      </View>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  base: {
    width: 176,
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: space[3] + 2,
    gap: space[2],
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  tokenPill: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  sym: { fontFamily: fontFamily.display, fontSize: 13, color: color.text.primary },
  state: { fontFamily: fontFamily.medium, fontSize: 11, color: color.text.muted },
  pnl: { fontFamily: fontFamily.display, fontSize: 21, lineHeight: 26, letterSpacing: -0.6 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  trader: { flex: 1, fontSize: 12 },
});
