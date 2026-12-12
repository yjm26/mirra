import { Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import { useSession } from '@/features/session';
import { CoinGeckoCredit, Avatar, ListSkeleton, PnlText, QueryView, Screen, Text, Tappable } from '@/shared/ui';
import { formatPct } from '@/shared/lib/format';
import { color, motion, radius, space } from '@/shared/theme';
import { useTopTraders } from './api';

export function LeaderboardScreen() {
  const traders = useTopTraders();
  const { followed, toggleFollow } = useSession();

  return (
    <Screen>
      <Text variant="label" tone="muted">
        TOP TRADERS ON TRENDING TOKENS
      </Text>
      <QueryView query={traders} loading={<ListSkeleton count={6} />} isEmpty={(d) => d.length === 0}>
        {(list) => (
          <View>
            {list.map((t, i) => {
              const on = followed.includes(t.address);
              return (
                <Animated.View key={t.address} entering={motion.enterUp(i)}>
                  <Tappable style={styles.row} bleed={space[3]} onPress={() => router.push({ pathname: '/wallet/[address]', params: { address: t.address } })} accessibilityRole="link">
                    <Text variant="numberSm" tone={i < 3 ? 'primary' : 'muted'} style={{ width: 20 }}>
                      {i + 1}
                    </Text>
                    <Avatar seed={t.address} size={44} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {t.name}
                      </Text>
                      <Pressable onPress={() => toggleFollow(t.address)} style={[styles.follow, on && styles.followOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                        <Text variant="caption" tone={on ? 'muted' : 'primary'} style={{ fontSize: 12, fontWeight: '500' }}>
                          {on ? 'Following' : 'Follow'}
                        </Text>
                      </Pressable>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <PnlText variant="numberSm" value={t.pnlUsd} compact style={{ fontSize: 16 }} />
                      <Text variant="caption" tone="muted">
                        {t.best ? `Best: ${t.best}` : `${formatPct(t.winRate)} win`}
                      </Text>
                    </View>
                  </Tappable>
                </Animated.View>
              );
            })}
          </View>
        )}
      </QueryView>
      <CoinGeckoCredit />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  follow: { alignSelf: 'flex-start', paddingHorizontal: space[2], paddingVertical: 2, borderRadius: radius.sm, backgroundColor: color.bg.raised },
  followOn: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.border.hairline },
});
