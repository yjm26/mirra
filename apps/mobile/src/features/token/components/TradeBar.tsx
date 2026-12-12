import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { TokenRef } from '@mirra/core';
import { color, space } from '@/shared/theme';
import { Button } from '@/shared/ui';
import { useTradeSheet } from '../store';

// Buy / Sell pinned to the bottom of token screens.
export function TradeBar({ token, priceUsd }: { token: TokenRef; priceUsd: number | null }) {
  const insets = useSafeAreaInsets();
  const open = useTradeSheet((s) => s.open);
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space[3]) }]}>
      <Button label="Sell" variant="secondary" style={styles.btn} onPress={() => open(token, 'sell', priceUsd)} />
      <Button label={`Buy ${token.symbol}`} style={[styles.btn, { flex: 2 }]} onPress={() => open(token, 'buy', priceUsd)} />
    </View>
  );
}

// Space to leave under scroll content so the bar never covers it.
export const TRADE_BAR_SPACE = 96;

const styles = StyleSheet.create({
  btn: { flex: 1, borderRadius: 0, minHeight: 54 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: space[2], paddingHorizontal: space[5], paddingTop: space[3], backgroundColor: color.bg.base, borderTopWidth: 1, borderTopColor: color.border.hairline },
});
