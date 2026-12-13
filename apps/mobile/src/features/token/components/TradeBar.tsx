import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Zap } from 'lucide-react-native';
import type { TokenRef } from '@mirra/core';
import { useSession } from '@/features/session';
import { formatUsd } from '@/shared/lib/format';
import { color, space, radius } from '@/shared/theme';
import { Button, Tappable } from '@/shared/ui';
import { useTradeSheet } from '../store';

// Buy / Sell pinned to the bottom of token screens, with a one-tap quick buy.
export function TradeBar({
  token,
  priceUsd,
  onBeforeOpen,
}: {
  token: TokenRef;
  priceUsd: number | null;
  onBeforeOpen?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const open = useTradeSheet((s) => s.open);
  const quickUsd = useSession((s) => s.quickBuyUsd);

  const go = (side: 'buy' | 'sell', usd?: number) => {
    if (onBeforeOpen) {
      onBeforeOpen();
      setTimeout(() => open(token, side, priceUsd, usd), 260);
    } else {
      open(token, side, priceUsd, usd);
    }
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space[3]) }]}>
      <View style={styles.row}>
        <Button label="Sell" variant="secondary" style={styles.btn} onPress={() => go('sell')} />
        <Button label={`Buy ${token.symbol}`} style={[styles.btn, { flex: 2 }]} onPress={() => go('buy')} />
        <Tappable style={styles.quick} hoverColor={color.border.strong} accessibilityRole="button" accessibilityLabel={`Quick buy ${formatUsd(quickUsd)}`} onPress={() => go('buy', quickUsd)}>
          <Zap size={20} color={color.text.primary} fill={color.text.primary} strokeWidth={1.5} />
        </Tappable>
      </View>
    </View>
  );
}

// Space to leave under scroll content so the bar never covers it.
export const TRADE_BAR_SPACE = 96;

const styles = StyleSheet.create({
  btn: { flex: 1, minHeight: 54 },
  quick: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg.raised, borderRadius: radius.pill },
  row: { flexDirection: 'row', gap: space[2] },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space[5], paddingTop: space[3], backgroundColor: color.bg.base, borderTopWidth: 1, borderTopColor: color.border.hairline },
});
