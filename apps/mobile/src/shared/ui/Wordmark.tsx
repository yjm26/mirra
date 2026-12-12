import { View } from 'react-native';
import { fontFamily } from '../theme';
import { MirraMark } from './MirraMark';
import { Text } from './Text';

// Horizontal lockup: mark ≈ 1.1 × cap height, gap = 0.25 × mark.
export function Wordmark({ size = 40 }: { size?: number }) {
  const mark = size * 0.9;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: mark * 0.25 }} accessibilityRole="image" accessibilityLabel="Mirra">
      <MirraMark size={mark} />
      <Text style={{ fontFamily: fontFamily.display, fontSize: size, lineHeight: size * 1.15, letterSpacing: -size * 0.02 }}>Mirra</Text>
    </View>
  );
}
