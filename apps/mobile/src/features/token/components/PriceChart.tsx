import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CandlestickChart, ChartSpline } from 'lucide-react-native';
import { formatSignedPct, formatUsd, timeAgo } from '@/shared/lib/format';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { LineChart, Segmented, Skeleton, Tappable, Text } from '@/shared/ui';
import { useTokenChart, type Tf } from '../api';

const TFS = [
  { value: 'live', label: 'LIVE' },
  { value: '1h', label: '1H' },
  { value: '4h', label: '4H' },
  { value: 'all', label: 'ALL' },
] as const;

// Price headline and chart. Scrubbing the chart moves the price and change to that point.
export function PriceChart({ address, priceUsd, avgEntryUsd, compact }: { address: string; priceUsd: number | null; avgEntryUsd?: number | null; compact?: boolean }) {
  const [tf, setTf] = useState<Tf>('4h');
  const [at, setAt] = useState<number | null>(null);
  const [candles, setCandles] = useState(false);
  const chart = useTokenChart(address, tf);
  const pts = chart.data?.points ?? [];
  const pt = at !== null ? pts[at] : undefined;
  const price = pt?.p ?? priceUsd ?? pts.at(-1)?.p ?? null;
  const base = pts[0]?.p;
  const change = price !== null && base ? price / base - 1 : null;

  return (
    <View style={{ gap: space[3] }}>
      <View style={{ gap: 2 }}>
        <Text style={compact ? styles.priceSm : styles.price} accessibilityLabel={`Price ${price !== null ? formatUsd(price) : 'unknown'}`}>
          {price !== null ? formatUsd(price) : '—'}
        </Text>
        <Text variant="caption" tone="muted">
          {change !== null ? (
            <Text variant="caption" tone={change >= 0 ? 'up' : 'down'}>
              {formatSignedPct(change)}
            </Text>
          ) : null}
          {pt ? `  ${timeAgo(pt.t)}` : `  ${tf === 'all' ? 'all time' : tf === 'live' ? 'last 30m' : tf}`}
        </Text>
      </View>
      {pts.length > 1 ? (
        <LineChart
          data={pts.map((x) => x.p)}
          height={compact ? 170 : 200}
          onScrub={setAt}
          refLine={avgEntryUsd ? { value: avgEntryUsd, label: 'Avg. entry' } : undefined}
          candles={candles && pts.every((x) => x.o !== undefined) ? pts.map((x) => ({ o: x.o!, h: x.h!, l: x.l!, c: x.p })) : undefined}
          endLabel={price !== null && !pt ? formatUsd(pts.at(-1)!.p) : undefined}
        />
      ) : chart.isPending ? (
        <Skeleton height={compact ? 170 : 200} />
      ) : (
        <View style={[styles.empty, { height: compact ? 170 : 200 }]}>
          <Text variant="caption" tone="muted">
            No chart for this token yet
          </Text>
        </View>
      )}
      <View style={styles.controls}>
        <Segmented value={tf} options={TFS} onChange={(v) => (setAt(null), setTf(v))} />
        <View style={styles.sep} />
        <Tappable
          style={styles.mode}
          accessibilityRole="button"
          accessibilityLabel={candles ? 'Show line chart' : 'Show candles'}
          onPress={() => setCandles((c) => !c)}
        >
          {candles ? <ChartSpline size={18} color={color.text.primary} strokeWidth={1.75} /> : <CandlestickChart size={18} color={color.text.primary} strokeWidth={1.75} />}
        </Tappable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  price: { fontFamily: fontFamily.display, fontSize: 36, lineHeight: 42, letterSpacing: -1.3, color: color.text.primary, fontVariant: ['tabular-nums'] },
  priceSm: { fontFamily: fontFamily.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.9, color: color.text.primary, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: space[2] },
  sep: { width: 1, height: 20, backgroundColor: color.border.hairline },
  mode: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg.surface, borderRadius: radius.lg },
});
