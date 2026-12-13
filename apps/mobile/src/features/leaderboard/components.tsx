import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import Animated from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'
import { TrackButton } from '@/features/session'
import {
  CoinGeckoCredit,
  Avatar,
  ListSkeleton,
  PnlText,
  QueryView,
  Screen,
  Text,
  Tappable,
  usePullRefresh,
} from '@/shared/ui'
import { formatPct } from '@/shared/lib/format'
import { color, fontFamily, motion, radius, space } from '@/shared/theme'
import { leaderboardKeys, usePeriodTraders, type Period } from './api'
import { openWallet } from '@/features/wallet-profile/open'

const PERIODS = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
] as const

export function LeaderboardScreen() {
  const [period, setPeriod] = useState<Period>('7d')
  const traders = usePeriodTraders(period)
  const refresh = usePullRefresh([leaderboardKeys.traders])

  return (
    <Screen refreshControl={refresh}>
      <View style={styles.head}>
        <Text style={styles.title}>Leaderboard</Text>
        <View style={styles.periodRow} accessibilityRole="tablist">
          {PERIODS.map((p) => {
            const on = period === p.value
            return (
              <Pressable
                key={p.value}
                onPress={() => {
                  if (on) return
                  Haptics.selectionAsync().catch(() => {})
                  setPeriod(p.value)
                }}
                style={[styles.periodBtn, on && styles.periodBtnOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.periodText, on && styles.periodTextOn]}>{p.label}</Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      <QueryView query={traders} loading={<ListSkeleton count={7} />} isEmpty={(d) => d.length === 0}>
        {(list) => (
          <View style={styles.list}>
            {list.map((t, i) => {
              const first = i === 0
              const top3 = i < 3
              return (
                <Animated.View key={t.address} entering={motion.enterUp(Math.min(i, 8))}>
                  <Tappable
                    style={styles.row}
                    bleed={space[3]}
                    hoverColor={color.bg.surface}
                    onPress={() => openWallet(t.address)}
                    accessibilityRole="link"
                  >
                    <View style={[styles.rank, first ? styles.rankFirst : top3 ? styles.rankTop : null]}>
                      <Text
                        style={[
                          styles.rankText,
                          first ? styles.rankTextFirst : top3 ? styles.rankTextTop : null,
                        ]}
                      >
                        {i + 1}
                      </Text>
                    </View>
                    <Avatar seed={t.address} size={42} />
                    <View style={styles.mid}>
                      <Text style={styles.name} numberOfLines={1}>
                        {t.name}
                      </Text>
                      <View style={styles.sub}>
                        <TrackButton address={t.address} />
                        <Text variant="caption" tone="muted" numberOfLines={1} style={styles.meta}>
                          {t.trades} trades
                        </Text>
                      </View>
                    </View>
                    <View style={styles.right}>
                      <PnlText variant="numberSm" value={t.pnlUsd} compact style={styles.pnl} />
                      <Text variant="caption" tone="muted" style={styles.meta}>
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
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space[1] },
  title: { fontFamily: fontFamily.display, fontSize: 22, lineHeight: 28, letterSpacing: -0.6, color: color.text.primary },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: color.bg.surface,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: 2,
  },
  periodBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill },
  periodBtnOn: { backgroundColor: color.bg.raised },
  periodText: { fontFamily: fontFamily.medium, fontSize: 12, color: color.text.muted },
  periodTextOn: { color: color.text.primary },

  list: { gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  rank: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  rankFirst: { backgroundColor: color.accent.fill },
  rankTop: { backgroundColor: color.bg.raised, borderWidth: 1, borderColor: color.border.hairline },
  rankText: { fontFamily: fontFamily.medium, fontSize: 12, color: color.text.muted, fontVariant: ['tabular-nums'] },
  rankTextFirst: { fontFamily: fontFamily.display, color: color.accent.on },
  rankTextTop: { fontFamily: fontFamily.display, color: color.text.primary },

  mid: { flex: 1, gap: 4, minWidth: 0 },
  name: { fontFamily: fontFamily.display, fontSize: 15, lineHeight: 19, color: color.text.primary, letterSpacing: -0.2 },
  sub: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  meta: { fontSize: 12 },

  right: { alignItems: 'flex-end', gap: 3, minWidth: 84 },
  pnl: { fontFamily: fontFamily.display, fontSize: 16, lineHeight: 20, letterSpacing: -0.3 },
})
