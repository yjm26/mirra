import { Linking, Pressable } from 'react-native';
import { Text } from './Text';

// CoinGecko attribution, shown on every screen with CoinGecko data.
export function CoinGeckoCredit({ align = 'center' }: { align?: 'center' | 'left' }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Data by CoinGecko"
      onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
      style={{ alignSelf: align === 'center' ? 'center' : 'flex-start', paddingVertical: 8 }}
    >
      <Text variant="caption" tone="muted">
        Data by <Text variant="caption" tone="secondary" style={{ fontWeight: '600' }}>CoinGecko</Text>
      </Text>
    </Pressable>
  );
}
