import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { useNotificationPermission } from '@/features/settings/useNotificationPermission';
import { FeedCard, useFeed } from '@/features/following';
import { formatUsd } from '@/shared/lib/format';
import { color, space } from '@/shared/theme';
import { CoinGeckoCredit, EmptyState, ErrorState, Header, ListSkeleton, Screen, Tappable, Text } from '@/shared/ui';

// Trades by followed wallets over your alert minimum: the same ones that reach your lock screen.
export function AlertsScreen() {
  const followed = useSession((s) => s.followed);
  const minUsd = useSession((s) => s.minAlertUsd);
  const perm = useNotificationPermission();
  const feed = useFeed('following', followed);
  const list = (feed.data ?? []).filter((t) => t.totalUsd >= minUsd);

  return (
    <Screen>
      <Header title="Alerts" />
      {perm.state === 'undetermined' || perm.state === 'denied' ? (
        <Tappable style={styles.banner} hoverColor={color.bg.raised} accessibilityRole="button" onPress={() => void perm.request()}>
          <Bell size={18} color={color.text.primary} strokeWidth={1.75} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Turn on notifications</Text>
            <Text variant="caption" tone="muted">
              {perm.state === 'denied' ? 'Allow them in system settings' : 'Get a push the moment a wallet you follow trades'}
            </Text>
          </View>
        </Tappable>
      ) : null}

      {followed.length === 0 ? (
        <EmptyState
          icon={<Bell color={color.text.secondary} size={28} strokeWidth={1.5} />}
          title="No alerts yet"
          body="Follow a wallet to get its trades here."
          action={{ label: 'Find wallets', onPress: () => router.push('/leaderboard') }}
        />
      ) : feed.isPending ? (
        <ListSkeleton />
      ) : feed.isError ? (
        <ErrorState error={feed.error} onRetry={() => feed.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={<Bell color={color.text.secondary} size={28} strokeWidth={1.5} />}
          title="Quiet for now"
          body={`No trades over ${formatUsd(minUsd, true)} from the ${followed.length} wallets you follow yet.`}
          action={{ label: 'Change minimum', onPress: () => router.push('/settings/notifications') }}
        />
      ) : (
        <View style={{ gap: space[2] }}>
          <Text variant="caption" tone="muted">
            Trades over {formatUsd(minUsd, true)} from {followed.length} wallets you follow
          </Text>
          {list.map((t, i) => (
            <FeedCard key={t.id} item={t} index={i} />
          ))}
        </View>
      )}
      <CoinGeckoCredit />
    </Screen>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], backgroundColor: color.bg.surface },
});
