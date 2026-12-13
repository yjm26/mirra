import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useSession } from '@/features/session'
import {
  CoinGeckoCredit,
  Avatar,
  ListSkeleton,
  PnlText,
  QueryView,
  Screen,
  Segmented,
  Text,
  Tappable,
  usePullRefresh,
} from '@/shared/ui'
import { formatPct } from '@/shared/lib/format'
import { color, motion, radius, space } from '@/shared/theme'
import { leaderboardKeys, usePeriodTraders, type Period } from './api'
import { openWallet } from '@/features/wallet-profile/open'

const PERIODS = [
  { value: '24h', label: '24H' },
  { value: '7d', label: '7D' },
  { value: '30d', label: '30D' },
] as const

export function LeaderboardScreen() {
  const [period, setPeriod] = useState<Period>('7d')
  const traders = usePeriodTraders(period)
  const refresh = usePullRefresh([leaderboardKeys.traders])
  const { followed, toggleFollow } = useSession()

  return (
    <Screen refreshControl={refresh}>
      <View style={styles.head}>
        <Text variant="label" tone="muted">
          TOP PNL
        </Text>
        <Segmented value={period} options={PERIODS} onChange={setPeriod} />
      </View>
      <QueryView query={traders} loading={<ListSkeleton count={6} />} isEmpty={(d) => d.length === 0}>
        {(list) => (
          <View style={styles.group}>
            {list.map((t, i) => {
              const on = followed.includes(t.address)
              return (
                <Animated.View key={t.address} entering={motion.enterUp(i)}>
                  <Tappable
                    style={styles.row}
                    bleed={space[3]}
                    onPress={() => openWallet(t.address)}
                    accessibilityRole="link"
                  >
                    <View style={[styles.rank, i < 3 && styles.rankTop]}>
                      <Text variant="numberSm" tone={i < 3 ? 'inverse' : 'muted'} style={{ fontSize: 13 }}>
                        {i + 1}
                      </Text>
                    </View>
                    <Avatar seed={t.address} size={44} />
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text variant="bodyStrong" numberOfLines={1}>
                        {t.name}
                      </Text>
                      <View style={styles.sub}>
                        <Pressable
                          onPress={() => toggleFollow(t.address)}
                          style={[styles.follow, on && styles.followOn]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on }}
                        >
                          <Text
                            variant="caption"
                            tone={on ? 'muted' : 'primary'}
                            style={{ fontSize: 12, fontWeight: '500' }}
                          >
                            {on ? 'Tracking' : 'Track'}
                          </Text>
                        </Pressable>
                        <Text variant="caption" tone="muted">
                          {t.trades} trades
                        </Text>
                      </View>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <PnlText variant="numberSm" value={t.pnlUsd} compact style={{ fontSize: 16 }} />
                      <Text variant="caption" tone="muted">
                        {t.best ? `Best: ${t.best}` : `${formatPct(t.winRate)} win`}
                      </Text>
                    </View>
                  </Tappable>
                </Animated.View>
              )
            })}
          </View>
        )}
      </QueryView>
      <CoinGeckoCredit />
    </Screen>
  )
}

const styles = StyleSheet.create({
  sub: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  group: { backgroundColor: color.bg.surface, borderRadius: radius.lg, paddingHorizontal: space[4], overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.hairline },
  rank: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  rankTop: { backgroundColor: color.bg.inverse, borderRadius: radius.sm },
  follow: {
    alignSelf: 'flex-start',
    paddingHorizontal: space[2],
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: color.bg.raised,
  },
  followOn: { backgroundColor: 'transparent', borderWidth: 1, borderColor: color.border.hairline, borderRadius: radius.pill },
})
