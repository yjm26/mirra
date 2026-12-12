import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Users } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { CoinGeckoCredit, EmptyState, QueryView, Screen, Segmented } from '@/shared/ui';
import { color, space } from '@/shared/theme';
import { useFeed } from '../api';
import { FeedCard } from './FeedCard';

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
      <View style={styles.tabs}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'for_you', label: 'For you' },
            { value: 'following', label: 'Following' },
          ]}
        />
        <View style={styles.live} accessibilityLabel="Live">
          <View style={styles.dot} />
        </View>
      </View>
      <QueryView
        query={feed}
        isEmpty={(d) => d.length === 0}
        empty={
          <EmptyState
            icon={<Users color={color.text.secondary} size={28} strokeWidth={1.5} />}
            title="No wallets yet"
            body="Follow a few wallets and their trades show up here."
            action={{ label: 'Find wallets', onPress: () => router.push('/discover') }}
          />
        }
      >
        {(data) => (
          <View style={{ gap: space[2] }}>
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
  tabs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  live: { padding: space[2] },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.pnl.up },
});
