import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import type { TopTrade } from '@/shared/lib/mock';
import { formatUsd } from '@/shared/lib/format';
import { color, space, surface, radius } from '@/shared/theme';
import { Avatar, PnlText, Tappable, Text } from '@/shared/ui';

// Weekly top trade: PnL leads, trader under a divider.
export function TopTradeCard({ t }: { t: TopTrade }) {
  return (
    <Tappable
      onPress={() => router.push({ pathname: '/wallet/[address]', params: { address: t.traderAddress } })}
      accessibilityRole="button"
      accessibilityLabel={`${t.trader} made ${formatUsd(t.pnlUsd)} on ${t.token.symbol}`}
      style={[surface.card, styles.base]}
      hoverColor={color.bg.raised}
    >
      <View style={styles.pad}>
        <View style={styles.row}>
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>
            {t.token.symbol}
          </Text>
          <View style={[styles.status, t.open ? styles.statusOpen : styles.statusClosed]}>
            <Text variant="label" style={{ fontSize: 10, color: t.open ? color.text.primary : color.text.secondary }}>
              {t.open ? 'Holding' : 'Sold · 24h'}
            </Text>
          </View>
        </View>
        <PnlText variant="number" value={t.pnlUsd} compact={Math.abs(t.pnlUsd) >= 10_000} numberOfLines={1} />
      </View>
      <View style={[styles.row, styles.foot]}>
        <Avatar seed={t.traderAddress} size={20} />
        <Text variant="caption" numberOfLines={1} style={{ flex: 1 }}>
          {t.trader}
        </Text>
        <Text variant="caption" tone="muted">
          ›
        </Text>
      </View>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  base: { width: 228, overflow: 'hidden', borderRadius: radius.lg },
  pad: { padding: space[4], gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  foot: { paddingHorizontal: space[4], paddingVertical: space[3], borderTopWidth: 2, borderTopColor: surface.divider },
  status: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill },
  statusOpen: { backgroundColor: color.bg.base },
  statusClosed: { borderWidth: 1, borderColor: color.border.strong, borderRadius: radius.pill },
});
