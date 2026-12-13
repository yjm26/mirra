import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useSession } from '@/features/session';
import { CoinGeckoCredit, EmptyState, QueryView, Screen, Text } from '@/shared/ui';
import { color, fontFamily, space } from '@/shared/theme';
import { useFeed } from '../api';
import { FeedCard } from './FeedCard';

const FEED_TABS = [
  { value: 'for_you', label: 'For you' },
  { value: 'following', label: 'Tracked' },
] as const;

export function FollowingScreen() {
  const followed = useSession((s) => s.followed);
  const [tab, setTab] = useState<'for_you' | 'following'>('for_you');
  const feed = useFeed(tab, followed);

  return (
    <Screen
      refreshControl={
        <RefreshControl refreshing={feed.isRefetching} onRefresh={() => void feed.refetch()} tintColor={color.text.secondary} />
      }
    >
      <View style={styles.head}>
        <View style={styles.tabsLeft} accessibilityRole="tablist">
          {FEED_TABS.map((t) => {
            const on = tab === t.value;
            return (
              <Pressable
                key={t.value}
                onPress={() => {
                  if (on) return;
                  Haptics.selectionAsync().catch(() => {});
                  setTab(t.value);
                }}
                style={styles.tabItem}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.live} accessibilityLabel="Live">
          <View style={styles.dot} />
          <Text style={styles.liveText}>Live</Text>
        </View>
      </View>

      <QueryView
        query={feed}
        isEmpty={(d) => d.length === 0}
        empty={
          <EmptyState
            icon="users"
            title="No wallets yet"
            body="Track wallets to see their trades."
            action={{ label: 'Find wallets', onPress: () => router.push('/discover') }}
          />
        }
      >
        {(data) => (
          <View style={{ gap: space[3] }}>
            {data.map((f, i) => (
              <FeedCard key={f.id} item={f} index={i} />
            ))}
          </View>
        )}
      </QueryView>
      <CoinGeckoCredit />
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space[1] },
  tabsLeft: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  tabItem: { paddingVertical: 4 },
  tabText: { fontFamily: fontFamily.medium, fontSize: 20, lineHeight: 26, letterSpacing: -0.5, color: color.text.muted },
  tabTextOn: { fontFamily: fontFamily.display, color: color.text.primary },
  live: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.pnl.up },
  liveText: { fontFamily: fontFamily.medium, fontSize: 12, color: color.text.muted },
});
