import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Check } from 'lucide-react-native';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Tappable, Text } from '@/shared/ui';
import { useSession } from './store';

// The one Track control: gray capsule, then a quieter "Tracking" with a check.
// md sits on the gray page, so its done state is white; sm sits in white cards.
export function TrackButton({ address, size = 'sm', style }: { address: string; size?: 'sm' | 'md'; style?: StyleProp<ViewStyle> }) {
  const on = useSession((s) => s.followed.includes(address));
  const toggle = useSession((s) => s.toggleFollow);
  const md = size === 'md';
  return (
    <Tappable
      style={[styles.base, md ? styles.md : styles.sm, { backgroundColor: on ? (md ? color.bg.surface : color.bg.base) : color.bg.raised }, style]}
      hoverColor={on ? color.bg.raised : color.border.strong}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={on ? 'Stop tracking' : 'Track'}
      onPress={() => toggle(address)}
    >
      {on ? <Check size={md ? 16 : 12} color={color.text.muted} strokeWidth={2.25} /> : null}
      <Text variant={md ? 'bodyStrong' : 'caption'} style={{ color: on ? color.text.muted : color.text.primary, fontFamily: md ? undefined : fontFamily.medium }}>
        {on ? 'Tracking' : 'Track'}
      </Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: radius.pill },
  sm: { minHeight: 26, paddingHorizontal: 10 },
  md: { minHeight: 50, paddingHorizontal: space[5] },
});
