import { StyleSheet, View } from 'react-native';
import { color, space, radius } from '@/shared/theme';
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
// One line on what the tags cover and how far the launch read got.
export function HolderNote({ data }: { data: TaggedHolders }) {
  return (
    <Text variant="caption" tone="muted">
      {data.launchSkipped
        ? 'Of the top 20 holders. Sniper and insider checks run on tokens under 30 days old.'
        : data.pending
          ? 'Reading launch trades for snipers and insiders…'
          : data.launch
            ? `Of the top 20 holders. Launch read up to ${Math.round((data.launch.scannedUntil - data.launch.at) / 1000)}s in.`
            : 'Of the top 20 holders. Launch trades not available.'}
    </Text>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 6, paddingVertical: 1, backgroundColor: color.bg.base },
  chipText: { fontSize: 11, lineHeight: 16 },
  grid: { flexDirection: 'row', gap: 2, backgroundColor: color.bg.base },
  cell: { flex: 1, gap: 2, padding: space[3], backgroundColor: color.bg.surface, borderRadius: radius.md },
});
