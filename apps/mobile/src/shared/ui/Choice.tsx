import { Pressable, StyleSheet, View } from 'react-native';
import { color, space, radius } from '../theme';
import { Text } from './Text';

// One row of choices, the picked one filled.
export function Choice<T extends number | string | null>({ value, options, label, onChange }: { value: T; options: readonly T[]; label: (v: T) => string; onChange: (v: T) => void }) {
  return (
    <View style={styles.seg} accessibilityRole="radiogroup">
      {options.map((v) => {
        const on = v === value;
        return (
          <Pressable key={String(v)} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(v)} style={[styles.segItem, on && styles.segOn]}>
            <Text variant="numberSm" numberOfLines={1} style={{ color: on ? color.accent.on : color.text.secondary }}>
              {label(v)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// A labelled settings block.
export function Field({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <Text variant="label" tone="muted">
        {title}
      </Text>
      {children}
      {hint ? (
        <Text variant="caption" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  seg: { flexDirection: 'row', backgroundColor: color.bg.raised, padding: 4, borderRadius: radius.md, overflow: 'hidden' },
  segItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  segOn: { backgroundColor: color.accent.fill, borderRadius: radius.sm },
});
