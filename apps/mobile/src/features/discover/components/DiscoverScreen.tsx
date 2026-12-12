import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import { Search } from 'lucide-react-native';
import { CoinGeckoCredit, Card, Header, QueryView, Screen, Text, TokenBadge, Tappable } from '@/shared/ui';
import { formatSignedPct } from '@/shared/lib/format';
import { color, fontFamily, motion, radius, space } from '@/shared/theme';
import { findToken, useTrendingTokens } from '../api';

export function DiscoverScreen() {
  const [q, setQ] = useState('');
  const [miss, setMiss] = useState(false);
  const trending = useTrendingTokens();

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

      <Text variant="label" tone="muted" style={{ marginTop: space[2] }}>
        TRENDING ON SOLANA
      </Text>
      <QueryView query={trending}>
        {(tokens) => (
          <View style={{ gap: space[2] }}>
            {tokens.map(({ token: t, change24hPct }, i) => (
              <Animated.View key={t.address} entering={motion.enterUp(i)}>
                <Tappable onPress={() => open(t.address)} accessibilityRole="button" accessibilityLabel={`Open ${t.name}`} style={[styles.row, styles.card]} hoverColor={color.bg.raised}>
                      <TokenBadge symbol={t.symbol} imageUrl={t.imageUrl} />
                      <View style={{ flex: 1 }}>
                        <Text variant="bodyStrong">{t.symbol}</Text>
                        <Text variant="caption" tone="muted" numberOfLines={1}>
                          {t.name}
                        </Text>
                      </View>
                      {change24hPct !== null ? (
                        <Text variant="caption" tone={change24hPct >= 0 ? 'up' : 'down'}>
                          {formatSignedPct(change24hPct)}
                        </Text>
                      ) : null}
                      <Text variant="caption" tone="secondary">
                        Holders ›
                      </Text>
                </Tappable>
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
  card: { backgroundColor: color.bg.surface, padding: space[4] },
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
