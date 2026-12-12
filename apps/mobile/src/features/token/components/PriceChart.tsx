import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { formatSignedPct, formatUsd, timeAgo } from '@/shared/lib/format';
import { color, space } from '@/shared/theme';
import { LineChart, Segmented, Skeleton, Text } from '@/shared/ui';
import { useTokenChart, type Tf } from '../api';

const TFS = [
  { value: '1h', label: '1H' },
  { value: '4h', label: '4H' },
  { value: 'all', label: 'ALL' },
] as const;

// Price headline and chart. Scrubbing the chart moves the price and change to that point.
export function PriceChart({ address, priceUsd, avgEntryUsd, compact }: { address: string; priceUsd: number | null; avgEntryUsd?: number | null; compact?: boolean }) {
  const [tf, setTf] = useState<Tf>('4h');
  const [at, setAt] = useState<number | null>(null);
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
          {pt ? `  ${timeAgo(pt.t)}` : `  ${tf === 'all' ? 'all time' : tf}`}
        </Text>
      </View>
      {pts.length > 1 ? (
        <LineChart
          data={pts.map((x) => x.p)}
          height={compact ? 170 : 200}
          onScrub={setAt}
          refLine={avgEntryUsd ? { value: avgEntryUsd, label: 'Avg. entry' } : undefined}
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
      <View style={{ alignItems: 'flex-end' }}>
        <Segmented value={tf} options={TFS} onChange={(v) => (setAt(null), setTf(v))} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  price: { fontFamily: 'Switzer-Light', fontSize: 40, lineHeight: 46, letterSpacing: -1, color: color.text.primary, fontVariant: ['tabular-nums'] },
  priceSm: { fontFamily: 'Switzer-Light', fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: color.text.primary, fontVariant: ['tabular-nums'] },
  empty: { alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg.surface },
});
