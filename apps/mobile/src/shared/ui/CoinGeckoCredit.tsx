import { Linking, Pressable } from 'react-native';
import { Text } from './Text';

// CoinGecko attribution, shown on every screen with CoinGecko data.
export function CoinGeckoCredit({ align = 'center' }: { align?: 'center' | 'left' }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel="Powered by CoinGecko API"
      onPress={() => void Linking.openURL('https://www.coingecko.com/en/api/?utm_source=mirra&utm_medium=referral')}
      style={{ alignSelf: align === 'center' ? 'center' : 'flex-start', paddingVertical: 8 }}
    >
      <Text variant="caption" tone="muted">
        Powered by <Text variant="caption" tone="secondary" style={{ fontWeight: '600' }}>CoinGecko API</Text>
      </Text>
    </Pressable>
  );
}
