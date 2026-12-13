import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Bell, Trash2 } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { useNotificationPermission } from '@/features/settings/useNotificationPermission';
import { FeedCard, useFeed } from '@/features/following';
import { useCoinSheet } from '@/features/token';
import { formatUsd } from '@/shared/lib/format';
import { color, fontFamily, space, radius } from '@/shared/theme';
import { CoinGeckoCredit, EmptyState, ErrorState, Header, ListSkeleton, Screen, Tappable, Text, TokenBadge } from '@/shared/ui';

// Trades by followed wallets over your alert minimum + active price targets.
export function AlertsScreen() {
  const followed = useSession((s) => s.followed);
  const minUsd = useSession((s) => s.minAlertUsd);
  const priceAlerts = useSession((s) => s.priceAlerts);
  const removePriceAlert = useSession((s) => s.removePriceAlert);
  const activeAlerts = useMemo(() => (priceAlerts ?? []).filter((a) => !a.triggered), [priceAlerts]);
  const perm = useNotificationPermission();
  const feed = useFeed('following', followed);
  const list = (feed.data ?? []).filter((t) => t.totalUsd >= minUsd);

  return (
    <Screen>
      <Header title="Alerts" back />
      {perm.state === 'undetermined' || perm.state === 'denied' ? (
        <Tappable style={styles.banner} hoverColor={color.bg.raised} accessibilityRole="button" onPress={() => void perm.request()}>
          <Bell size={18} color={color.text.primary} strokeWidth={1.75} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Turn on notifications</Text>
            <Text variant="caption" tone="muted">
              {perm.state === 'denied' ? 'Allow them in system settings' : 'Get a push when a wallet you track trades'}
            </Text>
          </View>
        </Tappable>
      ) : null}

      {activeAlerts.length > 0 ? (
        <View style={styles.alertCard}>
          <View style={styles.alertHead}>
            <Text style={styles.alertHeading}>Active price alerts</Text>
            <Text variant="caption" tone="muted">
              {activeAlerts.length}
            </Text>
          </View>
          {activeAlerts.map((a) => (
            <View key={a.id} style={styles.alertRow}>
              <Pressable style={styles.alertMain} onPress={() => useCoinSheet.getState().open(a.mint)} accessibilityRole="button" accessibilityLabel={`Open ${a.symbol}`}>
                <TokenBadge symbol={a.symbol} imageUrl={a.imageUrl} size={32} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={styles.alertSym} numberOfLines={1}>
                    {a.symbol}
                  </Text>
                  <Text variant="caption" tone="muted">
                    {a.direction === 'above' ? 'Above' : 'Below'} {formatUsd(a.targetPriceUsd)}
                  </Text>
                </View>
              </Pressable>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  removePriceAlert(a.id);
                }}
                hitSlop={8}
                style={styles.alertDel}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${a.symbol} alert`}
              >
                <Trash2 size={15} color={color.text.muted} strokeWidth={1.9} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {followed.length === 0 ? (
        activeAlerts.length > 0 ? (
          <Tappable style={styles.banner} hoverColor={color.bg.raised} accessibilityRole="button" onPress={() => router.push('/tracker')}>
            <Bell size={18} color={color.text.muted} strokeWidth={1.75} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">Track a wallet for trade alerts</Text>
              <Text variant="caption" tone="muted">
                Get live pushes when smart wallets buy or sell.
              </Text>
            </View>
          </Tappable>
        ) : (
          <EmptyState
            icon="bell"
            fill
            title="No alerts yet"
            body="Track a wallet or set a price target on any token."
            action={{ label: 'Find wallets', onPress: () => router.push('/tracker') }}
          />
        )
      ) : feed.isPending ? (
        <ListSkeleton />
      ) : feed.isError ? (
        <ErrorState error={feed.error} onRetry={() => feed.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon="bell"
          fill
          title="Quiet for now"
          body={`No trades over ${formatUsd(minUsd, true)} from the ${followed.length} wallets you track yet.`}
          action={{ label: 'Change minimum', onPress: () => router.push('/settings/notifications') }}
        />
      ) : (
        <View style={{ gap: space[2] }}>
          <Text variant="caption" tone="muted">
            Trades over {formatUsd(minUsd, true)} from {followed.length} wallets you track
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
  banner: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], backgroundColor: color.bg.surface, borderRadius: radius.lg, overflow: 'hidden' },
  alertCard: { backgroundColor: color.bg.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: color.border.hairline, padding: space[4], gap: space[2] },
  alertHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  alertHeading: { fontFamily: fontFamily.display, fontSize: 15, color: color.text.primary },
  alertRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingTop: space[2], borderTopWidth: StyleSheet.hairlineWidth, borderColor: color.border.hairline },
  alertMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3] },
  alertSym: { fontFamily: fontFamily.display, fontSize: 14, color: color.text.primary },
  alertDel: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
