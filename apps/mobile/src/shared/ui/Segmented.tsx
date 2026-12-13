import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { color, fontFamily, radius, space } from '../theme';
import { Text } from './Text';

// Compact pill switch for ranges & filters. Set `scrollable` when labels may exceed phone width.
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  inverse,
  scrollable,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  inverse?: boolean;
  scrollable?: boolean;
}) {
  const items = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable
        key={o.value}
        onPress={() => {
          if (on) return;
          Haptics.selectionAsync().catch(() => {});
          onChange(o.value);
        }}
        style={[styles.item, on && (inverse ? styles.onInverse : styles.on)]}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
      >
        <Text
          variant="caption"
          tone={inverse ? (on ? 'onInverse' : 'onInverseMuted') : on ? 'primary' : 'muted'}
          style={{ fontFamily: on ? fontFamily.display : fontFamily.medium }}
        >
          {o.label}
        </Text>
      </Pressable>
    );
  });

  if (scrollable) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollWrap}>
        <View style={[styles.row, inverse ? styles.rowInverse : null]} accessibilityRole="tablist">
          {items}
        </View>
      </ScrollView>
    );
  }

  return (
    <View style={[styles.row, inverse ? styles.rowInverse : null]} accessibilityRole="tablist">
      {items}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollWrap: { paddingRight: space[4] },
  row: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: radius.pill, backgroundColor: color.dark ? color.bg.surface : color.bg.raised, borderWidth: 1, borderColor: color.border.hairline, alignSelf: 'flex-start' },
  rowInverse: { backgroundColor: color.onInverse.hairline, borderWidth: 0 },
  item: { paddingHorizontal: space[3], paddingVertical: 6, borderRadius: radius.pill },
  on: { backgroundColor: color.dark ? color.bg.raised : color.bg.surface, borderRadius: radius.pill },
  onInverse: { backgroundColor: color.onInverse.raised, borderRadius: radius.pill },
});
