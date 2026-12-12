import { Pressable, StyleSheet, View } from 'react-native';
import { color, space } from '../theme';
import { Text } from './Text';

// Full-width underline tabs for switching a screen's lists.
export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} style={styles.item} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            <Text variant="bodyStrong" tone={on ? 'primary' : 'muted'}>
              {o.label}
            </Text>
            <View style={[styles.bar, on && styles.barOn]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: color.border.hairline },
  item: { flex: 1, alignItems: 'center', paddingTop: space[2], gap: space[2] },
  bar: { height: 2, alignSelf: 'stretch', marginBottom: -1 },
  barOn: { backgroundColor: color.text.primary },
});
