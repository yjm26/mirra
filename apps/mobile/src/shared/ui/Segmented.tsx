import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { color, radius, space } from '../theme';
import { Text } from './Text';

// Small pill switch: ranges, filters.
export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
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
            style={[styles.item, on && styles.on]}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
          >
            <Text variant="caption" tone="muted" style={[{ fontWeight: '500' }, on && { color: color.accent.on }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space[1] },
  item: { paddingHorizontal: space[3], paddingVertical: 6, borderRadius: radius.sm },
  on: { backgroundColor: color.accent.fill },
});
