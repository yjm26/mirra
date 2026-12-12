import { StyleSheet, View } from 'react-native';
import { color, space } from '@/shared/theme';
import { Text } from '@/shared/ui';
import type { HolderTag, TaggedHolders } from '../api';

const tone = (id: HolderTag['id']) => (id === 'sniper' || id === 'insider' || id === 'dev' ? 'down' : id === 'early' ? 'up' : 'secondary');

export function TagChip({ tag }: { tag: HolderTag }) {
  return (
    <View style={styles.chip} accessibilityLabel={`${tag.label}: ${tag.reason}`}>
      <Text variant="caption" tone={tone(tag.id)} style={styles.chipText}>
        {tag.label}
      </Text>
    </View>
  );
}

// Share of supply held by each kind of wallet in the top holders.
export function HolderSummary({ data }: { data: TaggedHolders }) {
  const s = data.summary;
  const cells = [
    { label: 'Top 10', value: s.top10Pct, tone: 'primary' as const },
    { label: 'Snipers', value: s.sniperPct, tone: s.sniperPct > 5 ? ('down' as const) : ('primary' as const) },
    { label: 'Insiders', value: s.insiderPct, tone: s.insiderPct > 5 ? ('down' as const) : ('primary' as const) },
    { label: 'Early', value: s.earlyPct, tone: 'primary' as const },
  ];
  return (
    <View style={{ gap: space[2] }}>
      <View style={styles.grid}>
        {cells.map((c) => (
          <View key={c.label} style={styles.cell}>
            <Text variant="caption" tone="muted">
              {c.label}
            </Text>
            <Text variant="numberSm" tone={c.tone}>
              {c.value.toFixed(1)}%
            </Text>
          </View>
        ))}
      </View>
      <Text variant="caption" tone="muted">
        {data.launchSkipped
          ? 'Of top 20 holders. Sniper and insider checks run on tokens under 30 days old.'
          : data.pending
          ? 'Reading launch trades for snipers and insiders…'
          : data.launch
            ? `Of top 20 holders. Launch read up to ${Math.round((data.launch.scannedUntil - data.launch.at) / 1000)}s in.`
            : 'Of top 20 holders. Launch trades not available.'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 6, paddingVertical: 1, backgroundColor: color.bg.base },
  chipText: { fontSize: 11, lineHeight: 16 },
  grid: { flexDirection: 'row', gap: 2, backgroundColor: color.bg.base },
  cell: { flex: 1, gap: 2, padding: space[3], backgroundColor: color.bg.surface },
});
