import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { color, radius, space } from '../theme';
import { Text } from './Text';

// Small pill switch: ranges, filters.
export function Segmented<T extends string>({ value, options, onChange, inverse }: { value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void; inverse?: boolean }) {
  return (
    <View style={[styles.row, inverse ? styles.rowInverse : null]} accessibilityRole="tablist">
      {options.map((o) => {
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
            <Text variant="caption" tone={inverse ? (on ? 'onInverse' : 'onInverseMuted') : on ? 'primary' : 'muted'} style={{ fontWeight: '500' }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 2, padding: 3, borderRadius: radius.pill, backgroundColor: color.bg.raised, alignSelf: 'flex-start' },
  rowInverse: { backgroundColor: color.onInverse.hairline },
  item: { paddingHorizontal: space[3], paddingVertical: 6, borderRadius: radius.pill },
  on: { backgroundColor: color.dark ? '#636366' : color.bg.surface, borderRadius: radius.pill, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  onInverse: { backgroundColor: color.onInverse.raised, borderRadius: radius.pill },
});
