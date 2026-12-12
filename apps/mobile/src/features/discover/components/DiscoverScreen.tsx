import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import { Search } from 'lucide-react-native';
import { CoinGeckoCredit, QueryView, Screen, Segmented, Text } from '@/shared/ui';
import { color, fontFamily, motion, radius, space } from '@/shared/theme';
import { findToken, useTrendingTokens, type Duration } from '../api';

const WINDOWS = [
  { value: '5m', label: '5M' },
  { value: '1h', label: '1H' },
  { value: '6h', label: '6H' },
  { value: '24h', label: '24H' },
] as const;
import { TrendingCard } from './TrendingCard';
import { TrendingInfo } from './TrendingInfo';

export function DiscoverScreen() {
  const [q, setQ] = useState('');
  const [miss, setMiss] = useState(false);
  const [win, setWin] = useState<Duration>('24h');
  const trending = useTrendingTokens(win);

  async function submit() {
    const query = q.trim();
    if (!query) return;
    setMiss(false);
    // An address goes straight to the token page, which shows its own 404.
    const hit = await findToken(query);
    if (hit) return open(hit.address);
    setMiss(true);
  }

  const open = (address: string) => router.push({ pathname: '/token/[address]', params: { address } });

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <View style={[styles.search, miss && styles.searchMiss]}>
        <Search color={color.text.muted} size={18} strokeWidth={1.75} />
        <TextInput
          value={q}
          onChangeText={(t) => {
            setQ(t);
            setMiss(false);
          }}
          onSubmitEditing={submit}
          placeholder="Symbol or token address"
          placeholderTextColor={color.text.muted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search tokens"
          style={styles.input}
        />
      </View>
      {miss ? (
        <Animated.View entering={motion.fadeIn}>
          <Text variant="caption" tone="down">
            No token called “{q.trim()}”. Try a symbol like WIF or paste an address.
          </Text>
        </Animated.View>
      ) : null}

      <View style={styles.head}>
        <Text variant="label" tone="muted">
          TRENDING
        </Text>
        <Segmented value={win} options={WINDOWS} onChange={setWin} />
      </View>
      <QueryView query={trending}>
        {(tokens) => (
          <View style={{ gap: space[2] }}>
            <TrendingInfo window={win} />
            {tokens.map((t, i) => (
              <Animated.View key={t.token.address} entering={motion.enterUp(i)}>
                <TrendingCard t={t} window={win} onPress={() => open(t.token.address)} />
              </Animated.View>
            ))}
          </View>
        )}
      </QueryView>
      <CoinGeckoCredit />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space[2] },
  card: { backgroundColor: color.bg.surface, padding: space[4], borderRadius: radius.lg, overflow: 'hidden' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: color.bg.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space[4],
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  searchMiss: { borderColor: color.pnl.down },
  input: { flex: 1, minHeight: 48, color: color.text.primary, fontFamily: fontFamily.regular, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
});
