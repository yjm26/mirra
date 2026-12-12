import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { color, space } from '@/shared/theme';
import { Tappable, Text } from '@/shared/ui';

const RULES = [
  ['Rank', 'GeckoTerminal trending: page views, volume and trades, and pool safety (liquidity, honeypot checks).'],
  ['Mindshare', 'Unique wallets buying in this window. The busiest coin is 100%.'],
  ['Smart', 'Wallets from our Top PnL board that bought in the last 24h.'],
  ['Fresh', 'Share of the latest 40 buyers whose wallet is under 7 days old.'],
  ['MC / FDV', 'FDV is shown when CoinGecko has no market cap for an unverified token.'],
] as const;

// What the trending list is ranked by, and what each number means.
export function TrendingInfo({ window }: { window: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Tappable style={styles.head} accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)}>
        <Text variant="caption" tone="muted" style={{ flex: 1 }}>
          Ranked by GeckoTerminal · {window}
        </Text>
        {open ? <ChevronUp size={14} color={color.text.muted} /> : <ChevronDown size={14} color={color.text.muted} />}
      </Tappable>
      {open ? (
        <View style={styles.body}>
          {RULES.map(([k, v]) => (
            <View key={k} style={styles.rule}>
              <Text variant="caption" style={styles.key}>
                {k}
              </Text>
              <Text variant="caption" tone="muted" style={{ flex: 1 }}>
                {v}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space[1], paddingVertical: space[2] },
  body: { gap: space[2], paddingBottom: space[3], borderBottomWidth: 1, borderBottomColor: color.border.hairline, marginBottom: space[2] },
  rule: { flexDirection: 'row', gap: space[3] },
  key: { width: 76, fontWeight: '600' },
});
