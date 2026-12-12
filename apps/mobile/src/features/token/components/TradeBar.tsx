import { StyleSheet, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Info, TriangleAlert, Zap } from 'lucide-react-native';
import type { TokenRef } from '@mirra/core';
import { useSession } from '@/features/session';
import { formatUsd } from '@/shared/lib/format';
import { color, space } from '@/shared/theme';
import { Button, Tappable, Text } from '@/shared/ui';
import { useTokenSafety } from '../api';
import { useTradeSheet } from '../store';

// Buy / Sell pinned to the bottom of token screens, with a one-tap quick buy.
export function TradeBar({ token, priceUsd }: { token: TokenRef; priceUsd: number | null }) {
  const insets = useSafeAreaInsets();
  const open = useTradeSheet((s) => s.open);
  const quickUsd = useSession((s) => s.quickBuyUsd);
  const safety = useTokenSafety(token.address);
  const path = usePathname();
  const tokenPath = `/token/${token.address}`;
  const unverified = safety.data?.verified === false;

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space[3]) }]}>
      {unverified ? (
        <Tappable
          style={styles.warn}
          accessibilityRole="link"
          accessibilityLabel="Unverified token, see the safety check"
          onPress={() => (path === tokenPath ? null : router.push({ pathname: '/token/[address]', params: { address: token.address } }))}
        >
          <TriangleAlert size={14} color={color.text.secondary} strokeWidth={2} />
          <Text variant="caption" tone="muted">
            Unverified token
          </Text>
          <Info size={14} color={color.text.muted} strokeWidth={2} />
        </Tappable>
      ) : null}
      <View style={styles.row}>
        <Button label="Sell" variant="secondary" style={styles.btn} onPress={() => open(token, 'sell', priceUsd)} />
        <Button label={`Buy ${token.symbol}`} style={[styles.btn, { flex: 2 }]} onPress={() => open(token, 'buy', priceUsd)} />
        <Tappable style={styles.quick} hoverColor={color.bg.raised} accessibilityRole="button" accessibilityLabel={`Quick buy ${formatUsd(quickUsd)}`} onPress={() => open(token, 'buy', priceUsd, quickUsd)}>
          <Zap size={20} color={color.text.primary} fill={color.text.primary} strokeWidth={1.5} />
        </Tappable>
      </View>
    </View>
  );
}

// Space to leave under scroll content so the bar never covers it.
export const TRADE_BAR_SPACE = 124;

const styles = StyleSheet.create({
  btn: { flex: 1, borderRadius: 0, minHeight: 54 },
  quick: { width: 54, height: 54, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.border.strong },
  row: { flexDirection: 'row', gap: space[2] },
  warn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: space[2] },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space[5], paddingTop: space[3], backgroundColor: color.bg.base, borderTopWidth: 1, borderTopColor: color.border.hairline },
});
