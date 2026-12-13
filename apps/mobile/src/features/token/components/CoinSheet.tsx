import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { router } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { ArrowUpRight, Bell, Copy, Star, X } from 'lucide-react-native'
import { useSession } from '@/features/session'
import { openWallet } from '@/features/wallet-profile/open'
import { formatUsd, shortAddress } from '@/shared/lib/format'
import { color, fontFamily, hitSlop, radius, space } from '@/shared/theme'
import { Button, CoinGeckoCredit, Sheet, Skeleton, Text, TokenBadge, toast } from '@/shared/ui'
import { useTaggedHolders, useTokenInfo } from '../api'
import { useCoinSheet, useTradeSheet } from '../store'
import { PriceChart } from './PriceChart'
import { PriceAlertSheet } from './PriceAlertSheet'
import { ConfluenceStrip } from './ConfluenceStrip'
import { SafetyCard } from './SafetyCard'

const QUICK = [25, 50, 100, 250] as const

// Quick look at a coin from any list: chart, numbers, buy. Full page one tap away.
export function CoinSheet() {
  const { address, seed, close } = useCoinSheet()
  return (
    <Sheet open={!!address} onClose={close} label="Coin" tall>
      {address ? <Body address={address} seed={seed} close={close} /> : null}
    </Sheet>
  )
}

function Body({
  address,
  seed,
  close,
}: {
  address: string
  seed: ReturnType<typeof useCoinSheet.getState>['seed']
  close: () => void
}) {
  const info = useTokenInfo(address)
  const t = info.data
  const ref = t?.token ?? seed
  const mc = t ? (t.supply && t.priceUsd ? t.supply * t.priceUsd : t.fdvUsd) : null
  const starred = useSession((s) => (s.watchlist ?? []).some((x) => x.address === address))
  const hasAlert = useSession((s) => (s.priceAlerts ?? []).some((a) => a.mint === address && !a.triggered))
  const quickBuyUsd = useSession((s) => s.quickBuyUsd)
  const toggleWatch = useSession((s) => s.toggleWatch)
  const [alertOpen, setAlertOpen] = useState(false)
  const quickChips = QUICK.includes(quickBuyUsd as (typeof QUICK)[number])
    ? [...QUICK]
    : [quickBuyUsd, ...QUICK.slice(0, 3)].sort((a, b) => a - b)

  const trade = (side: 'buy' | 'sell', usd?: number) => {
    if (!ref) return
    close()
    setTimeout(() => useTradeSheet.getState().open(ref, side, t?.priceUsd ?? null, usd), 260)
  }
  const full = () => {
    close()
    router.push({ pathname: '/token/[address]', params: { address } })
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.head}>
        {ref ? (
          <TokenBadge symbol={ref.symbol} imageUrl={ref.imageUrl} size={44} />
        ) : (
          <Skeleton width={44} height={44} round />
        )}
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={styles.titleRow}>
            <Text variant="heading" numberOfLines={1}>
              {ref?.symbol ?? '…'}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1} style={{ flexShrink: 1 }}>
              {ref?.name && ref.name.toLowerCase() !== ref.symbol?.toLowerCase() ? ref.name : ''}
            </Text>
          </View>
          <View style={styles.titleRow}>
            <Text variant="caption" tone="secondary" style={styles.num}>
              {mc ? `${formatUsd(mc, true)} MC` : '— MC'}
            </Text>
            <Pressable
              hitSlop={hitSlop}
              style={styles.ca}
              accessibilityRole="button"
              accessibilityLabel="Copy contract address"
              onPress={async () => {
                await Clipboard.setStringAsync(address).catch(() => {})
                toast.ok('Address copied')
              }}
            >
              <Text variant="caption" tone="muted">
                {shortAddress(address)}
              </Text>
              <Copy size={11} color={color.text.muted} strokeWidth={2} />
            </Pressable>
          </View>
        </View>
        {ref ? (
          <>
            <Pressable
              hitSlop={hitSlop}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {})
                setAlertOpen(true)
              }}
              style={styles.close}
              accessibilityRole="button"
              accessibilityLabel={`Price alert for ${ref.symbol}`}
            >
              <Bell
                size={14}
                color={hasAlert ? color.text.primary : color.text.secondary}
                fill={hasAlert ? color.text.primary : 'none'}
                strokeWidth={2}
              />
            </Pressable>
            <Pressable
              hitSlop={hitSlop}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {})
                toggleWatch(ref)
              }}
              style={styles.close}
              accessibilityRole="button"
              accessibilityState={{ selected: starred }}
              accessibilityLabel={starred ? `Unstar ${ref.symbol}` : `Star ${ref.symbol}`}
            >
              <Star
                size={15}
                color={starred ? color.text.primary : color.text.secondary}
                fill={starred ? color.text.primary : 'none'}
                strokeWidth={2}
              />
            </Pressable>
          </>
        ) : null}
        <Pressable
          hitSlop={hitSlop}
          onPress={close}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <X size={16} color={color.text.secondary} strokeWidth={2} />
        </Pressable>
      </View>

      {info.isError ? (
        <View style={[styles.body, { flex: 1, justifyContent: 'center', alignItems: 'center' }]}>
          <Text variant="heading">Not a Solana token</Text>
          <Text variant="caption" tone="muted" align="center">
            {shortAddress(address)} has no active DEX pool on CoinGecko. It might be a wallet address.
          </Text>
          <Button
            label="Open as wallet"
            onPress={() => {
              close()
              openWallet(address)
            }}
            style={{ marginTop: space[2], minWidth: 180 }}
          />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <PriceChart address={address} priceUsd={t?.priceUsd ?? null} compact />

            <ConfluenceStrip address={address} symbol={ref?.symbol} onOpenWallet={close} />

            <Holders address={address} />

            <View style={{ gap: space[3] }}>
              <Text variant="label" tone="muted">
                SAFETY
              </Text>
              <SafetyCard address={address} market={t} />
            </View>

            <CoinGeckoCredit />
          </ScrollView>

          <View style={styles.foot}>
            <View style={styles.quick}>
              {quickChips.map((q) => (
                <Pressable
                  key={q}
                  style={({ pressed }) => [
                    styles.chip,
                    q === quickBuyUsd && styles.chipActive,
                    pressed && { opacity: 0.7, transform: [{ scale: 0.96 }] },
                  ]}
                  onPress={() => trade('buy', q)}
                  accessibilityRole="button"
                  accessibilityLabel={`Buy $${q}`}
                >
                  <Text variant="caption" style={styles.chipText}>
                    ${q}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.actions}>
              <Button label="Sell" variant="secondary" onPress={() => trade('sell')} style={{ flex: 1 }} />
              <Button label={`Buy ${ref?.symbol ?? ''}`} onPress={() => trade('buy')} style={{ flex: 2 }} />
            </View>
            <Pressable onPress={full} style={styles.fullLink} accessibilityRole="link">
              <Text variant="caption" tone="secondary" style={{ fontFamily: fontFamily.medium }}>
                Full page
              </Text>
              <ArrowUpRight size={13} color={color.text.secondary} strokeWidth={2} />
            </Pressable>
          </View>
        </>
      )}
      {ref ? <PriceAlertSheet open={alertOpen} onClose={() => setAlertOpen(false)} token={ref} priceUsd={t?.priceUsd ?? null} /> : null}
    </View>
  )
}

// Who holds it: the bundle check in one line. Red when a group holds a lot.
function Holders({ address }: { address: string }) {
  const q = useTaggedHolders(address)
  const s = q.data?.summary
  // Without a launch read, snipers and insiders are unknown: a dash, not 0%.
  const launch = !!q.data?.launch
  const cells = [
    { label: 'Top 10', pct: s?.top10Pct, bad: 30, known: true },
    { label: 'Snipers', pct: s?.sniperPct, bad: 10, known: launch },
    { label: 'Insiders', pct: s?.insiderPct, bad: 10, known: launch },
  ]
  if (q.isError) return null
  return (
    <View style={styles.holders}>
      {cells.map((c, i) => (
        <View key={c.label} style={[styles.hCell, i > 0 && styles.hDivide]}>
          <Text variant="caption" tone="muted">
            {c.label}
          </Text>
          {c.pct === undefined ? (
            <Skeleton width={44} height={16} />
          ) : !c.known ? (
            <Text variant="bodyStrong" tone="muted" style={styles.num}>
              —
            </Text>
          ) : (
            <Text variant="bodyStrong" tone={c.pct >= c.bad ? 'down' : 'primary'} style={styles.num}>
              {c.pct.toFixed(1)}%
            </Text>
          )}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[5],
    paddingBottom: space[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border.hairline,
  },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: space[2] },
  ca: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  num: { fontVariant: ['tabular-nums'] },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: color.bg.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holders: {
    flexDirection: 'row',
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    paddingVertical: space[3],
  },
  hCell: { flex: 1, alignItems: 'center', gap: 2 },
  hDivide: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: color.border.hairline },
  body: { padding: space[5], gap: space[4] },
  foot: {
    paddingHorizontal: space[5],
    paddingTop: space[3],
    paddingBottom: space[6],
    gap: space[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border.hairline,
  },
  quick: { flexDirection: 'row', gap: space[2] },
  chip: {
    flex: 1,
    minHeight: 36,
    borderRadius: radius.pill,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    borderColor: color.border.strong,
    backgroundColor: color.bg.raised,
  },
  chipText: { fontFamily: fontFamily.medium, color: color.text.primary },
  actions: { flexDirection: 'row', gap: space[2] },
  fullLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
})
