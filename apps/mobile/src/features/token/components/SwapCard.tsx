import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { ArrowDown } from 'lucide-react-native';
import { motion, color, radius, space } from '@/shared/theme';
import { Text, TokenBadge } from '@/shared/ui';

export const SOL_IMAGE = 'https://coin-images.coingecko.com/coins/images/4128/large/solana.png';

export type SwapSide = { label: string; amount: string; sub?: string; symbol: string; imageUrl?: string | null };

// You pay / You get, with the arrow between them.
export function SwapCard({ pay, get }: { pay: SwapSide; get: SwapSide }) {
  const turn = useSharedValue(0);
  useEffect(() => {
    turn.value = withDelay(120, withSpring(1, { damping: 14, stiffness: 160 }));
  }, [turn]);
  const arrow = useAnimatedStyle(() => ({ opacity: turn.value, transform: [{ rotate: `${(1 - turn.value) * -120}deg` }, { scale: 0.7 + turn.value * 0.3 }] }));

  return (
    <View style={{ gap: 4 }}>
      <Row side={pay} index={0} />
      <Row side={get} index={1} />
      <View style={styles.arrowWrap} pointerEvents="none">
        <Animated.View style={[styles.arrow, arrow]}>
          <ArrowDown size={18} color={color.text.primary} strokeWidth={2} />
        </Animated.View>
      </View>
    </View>
  );
}

function Row({ side, index }: { side: SwapSide; index: number }) {
  return (
    <Animated.View entering={motion.enterUp(index)} style={styles.row} accessible accessibilityLabel={`${side.label} ${side.amount} ${side.symbol}`}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="caption" tone="muted">
          {side.label}
        </Text>
        <Text variant="number" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 28, lineHeight: 34 }}>
          {side.amount}
        </Text>
        {side.sub ? (
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {side.sub}
          </Text>
        ) : null}
      </View>
      <View style={styles.chip}>
        <TokenBadge symbol={side.symbol} imageUrl={side.imageUrl} size={22} />
        <Text variant="bodyStrong" numberOfLines={1}>
          {side.symbol}
        </Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], backgroundColor: color.bg.base, borderRadius: radius.md, padding: space[4] },
  chip: { flexDirection: 'row', alignItems: 'center', gap: space[2], backgroundColor: color.bg.raised, borderRadius: radius.pill, paddingVertical: 6, paddingLeft: 6, paddingRight: space[3], maxWidth: 140 },
  arrowWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  arrow: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: color.bg.raised,
    borderWidth: 4,
    borderColor: color.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
