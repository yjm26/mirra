import { useEffect, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { router, useLocalSearchParams } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { Plus, ScanLine, SlidersHorizontal } from 'lucide-react-native'
import type { TokenRef } from '@mirra/core'
import { QrScannerSheet } from '@/features/discover/components/QrScannerSheet'
import { TrackButton, useSession } from '@/features/session'
import { useFeed, type FeedItem } from '@/features/following/api'
import { usePeriodTraders } from '@/features/leaderboard/api'
import { useCoinSheet, useTradeSheet } from '@/features/token'
import { feeText, useMirraFee, useTokenInfo } from '@/features/token/api'
import { useWalletProfile } from '@/features/wallet-profile'
import { openWallet } from '@/features/wallet-profile/open'
import { formatPct, formatSignedUsd, formatUsd, shortAddress, timeAgo } from '@/shared/lib/format'
import { color, fontFamily, hitSlop, motion, space, radius } from '@/shared/theme'
import {
  Avatar,
  Button,
  CoinGeckoCredit,
  EmptyState,
  PnlText,
  Screen,
  Sheet,
  Skeleton,
  Tappable,
  Text,
  TokenBadge,
  toast,
} from '@/shared/ui'
import { isSolAddress, judge, money, rulesSummary, sellShare } from '../copy'
import { DEFAULT_RULES, spentToday, useCopyRules, useTracker, useWalletLabel, type Copy } from '../store'

type Tab = 'wallets' | 'copy' | 'lists' | 'insights'
const tint = (hex: string) => `${hex}1F`

// Aggregate tokens bought across tracked wallets for Insights & Confluence.
function aggregateTokenActivity(items: FeedItem[]) {
  const byToken = new Map<string, { token: TokenRef; wallets: Set<string>; buyUsd: number; sellUsd: number; mcs: number[] }>()
  for (const f of items) {
    let entry = byToken.get(f.token.address)
    if (!entry) {
      entry = { token: f.token, wallets: new Set(), buyUsd: 0, sellUsd: 0, mcs: [] }
      byToken.set(f.token.address, entry)
    }
    if (f.side === 'buy') {
      entry.wallets.add(f.wallet)
      entry.buyUsd += f.totalUsd
      if (f.mcUsd) entry.mcs.push(f.mcUsd)
    } else {
      entry.sellUsd += f.totalUsd
    }
  }
  return [...byToken.values()]
    .filter((x) => x.buyUsd > 0)
    .sort((a, b) => b.wallets.size - a.wallets.size || b.buyUsd - a.buyUsd)
}

// Tracker: Wallets · Copy · Lists · Insights (Cielo-grade depth, zero meaningless combined PnL card).
export function TrackerScreen() {
  const { tab: initialTab } = useLocalSearchParams<{ tab?: string }>()
  const followed = useSession((s) => s.followed)
  const rules = useTracker((s) => s.rules)
  const copying = followed.filter((a) => rules[a]?.on)
  const feed = useFeed('following', followed)
  const [tab, setTab] = useState<Tab>(initialTab === 'copy' ? 'copy' : 'wallets')
  const [adding, setAdding] = useState(false)
  const tokenStats = useMemo(() => aggregateTokenActivity(feed.data ?? []), [feed.data])

  useEffect(() => {
    if (initialTab === 'copy') setTab('copy')
    else if (initialTab === 'wallets') setTab('wallets')
  }, [initialTab])

  const switchTab = (next: Tab) => {
    if (next === tab) return
    Haptics.selectionAsync().catch(() => {})
    setTab(next)
  }

  const tabs: readonly { key: Tab; label: string }[] = [
    { key: 'wallets', label: `Wallets${followed.length ? ` ${followed.length}` : ''}` },
    { key: 'copy', label: `Copy${copying.length ? ` ${copying.length}` : ''}` },
    { key: 'lists', label: 'Lists' },
    { key: 'insights', label: 'Insights' },
  ]

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={feed.isRefetching}
          onRefresh={() => void feed.refetch()}
          tintColor={color.text.secondary}
        />
      }
    >
      <View style={styles.top}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsLeft}>
          {tabs.map((t) => {
            const on = tab === t.key
            return (
              <Pressable
                key={t.key}
                onPress={() => switchTab(t.key)}
                style={styles.tabItem}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.tabText, on && styles.tabTextOn]}>{t.label}</Text>
              </Pressable>
            )
          })}
        </ScrollView>
        <Pressable
          hitSlop={hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Track a wallet"
          style={styles.iconBtn}
          onPress={() => setAdding(true)}
        >
          <Plus size={18} color={color.text.primary} strokeWidth={2} />
        </Pressable>
      </View>

      {tab === 'wallets' ? (
        followed.length === 0 ? (
          <StarterPack onAdd={() => setAdding(true)} onLists={() => switchTab('lists')} />
        ) : (
          <View style={styles.group}>
            {followed.map((a, i) => (
              <WalletRow
                key={a}
                address={a}
                last={feed.data?.find((f) => f.wallet === a)}
                index={i}
                lastRow={i === followed.length - 1}
              />
            ))}
          </View>
        )
      ) : tab === 'copy' ? (
        copying.length === 0 ? (
          <EmptyState
            icon="wallet"
            fill
            title="No active copy rules"
            body="Tap Copy on any tracked wallet to configure presets, exit mirror, and TP/SL."
            action={{ label: followed.length ? 'View tracked wallets' : 'Explore lists', onPress: () => setTab(followed.length ? 'wallets' : 'lists') }}
          />
        ) : (
          <CopyList
            copying={copying}
            items={(feed.data ?? []).filter((f) => copying.includes(f.wallet))}
            loading={feed.isPending}
          />
        )
      ) : tab === 'lists' ? (
        <PublicLists />
      ) : (
        <InsightsTab stats={tokenStats} trackedCount={followed.length} onExplore={() => switchTab('lists')} />
      )}

      <CoinGeckoCredit />
      <AddWalletSheet open={adding} onClose={() => setAdding(false)} />
    </Screen>
  )
}

// Smart Money Starter Pack when no wallets are tracked yet.
function StarterPack({ onAdd, onLists }: { onAdd: () => void; onLists: () => void }) {
  const top = usePeriodTraders('7d')
  return (
    <View style={{ gap: space[4] }}>
      <View style={styles.starterHero}>
        <View style={{ gap: 4 }}>
          <Text style={styles.starterTitle}>Track winning wallets</Text>
          <Text variant="caption" tone="muted">
            Follow wallets to inspect their profiles, spot overlap buys, and queue 1-tap copy trades.
          </Text>
        </View>
        <View style={styles.starterActions}>
          <Button label="Add address" size="sm" onPress={onAdd} />
          <Button label="Browse lists" size="sm" variant="secondary" onPress={onLists} />
        </View>
      </View>

      <View style={{ gap: space[2] }}>
        <Text variant="label" tone="muted">
          TOP TRADERS · 7D
        </Text>
        {top.isPending ? (
          <View style={{ gap: space[2] }}>
            <Skeleton height={64} />
            <Skeleton height={64} />
            <Skeleton height={64} />
          </View>
        ) : top.data?.length ? (
          <View style={styles.group}>
            {top.data.slice(0, 5).map((t, i) => (
              <Tappable
                key={t.address}
                style={[styles.starterRow, i > 0 && styles.divideTop]}
                hoverColor={color.bg.raised}
                onPress={() => openWallet(t.address)}
              >
                <Avatar seed={t.address} size={38} />
                <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {t.name}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {t.trades} trades · {t.best ? `Best: ${t.best}` : `${formatPct(t.winRate)} win`}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <PnlText variant="numberSm" value={t.pnlUsd} compact style={{ fontFamily: fontFamily.display, fontSize: 14 }} />
                  <TrackButton address={t.address} />
                </View>
              </Tappable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  )
}

// Curated Smart-Money Lists (like Cielo's Public Lists) with 1-tap Track All.
function PublicLists() {
  const week = usePeriodTraders('7d')
  const day = usePeriodTraders('24h')
  const followMany = useSession((s) => s.followMany)
  const followed = useSession((s) => s.followed)

  const lists = useMemo(() => {
    const w = week.data ?? []
    const d = day.data ?? []
    return [
      {
        id: 'top7d',
        title: 'Top 7d PnL Whales',
        sub: 'Highest realized profit across Solana trending pools this week',
        wallets: w.slice(0, 5),
      },
      {
        id: 'winrate',
        title: 'High Win-Rate Traders',
        sub: 'Consistent traders with strong hit rates and active volume',
        wallets: [...w].filter((x) => x.winRate >= 0.55).sort((a, b) => b.winRate - a.winRate).slice(0, 5),
      },
      {
        id: 'hot24h',
        title: 'Hot Today (24h)',
        sub: 'Top performers moving size in the last 24 hours',
        wallets: d.slice(0, 5),
      },
    ].filter((l) => l.wallets.length > 0)
  }, [week.data, day.data])

  if (week.isPending && !lists.length) {
    return (
      <View style={{ gap: space[3] }}>
        <Skeleton height={140} />
        <Skeleton height={140} />
      </View>
    )
  }

  return (
    <View style={{ gap: space[3] }}>
      {lists.map((l) => {
        const addrs = l.wallets.map((w) => w.address)
        const allTracked = addrs.every((a) => followed.includes(a))
        return (
          <View key={l.id} style={styles.listCard}>
            <View style={styles.listHead}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.listTitle}>{l.title}</Text>
                <Text variant="caption" tone="muted">
                  {l.sub}
                </Text>
              </View>
              <Button
                label={allTracked ? 'Tracked' : `Track ${addrs.length}`}
                size="sm"
                variant={allTracked ? 'secondary' : 'primary'}
                disabled={allTracked}
                onPress={() => {
                  followMany(addrs)
                  toast.ok(`Tracking ${addrs.length} wallets`, l.title)
                }}
              />
            </View>
            <View style={styles.listMembers}>
              {l.wallets.slice(0, 4).map((w) => (
                <Tappable key={w.address} style={styles.memberRow} hoverColor={color.bg.raised} onPress={() => openWallet(w.address)}>
                  <Avatar seed={w.address} size={26} />
                  <Text variant="caption" style={{ flex: 1, fontFamily: fontFamily.medium, color: color.text.primary }} numberOfLines={1}>
                    {w.name}
                  </Text>
                  <Text variant="caption" tone="muted" style={styles.num}>
                    {formatPct(w.winRate)} win
                  </Text>
                  <PnlText variant="caption" value={w.pnlUsd} compact style={{ fontFamily: fontFamily.display, minWidth: 64, textAlign: 'right' }} />
                </Tappable>
              ))}
            </View>
          </View>
        )
      })}
    </View>
  )
}

// Insights: overlap buys & most accumulated tokens across tracked wallets.
function InsightsTab({ stats, trackedCount, onExplore }: { stats: ReturnType<typeof aggregateTokenActivity>; trackedCount: number; onExplore: () => void }) {
  if (trackedCount === 0) {
    return (
      <EmptyState
        icon="users"
        fill
        title="No insights yet"
        body="Track wallets or follow a public list to see token overlap and smart-money flow."
        action={{ label: 'Browse lists', onPress: onExplore }}
      />
    )
  }

  const overlaps = stats.filter((s) => s.wallets.size >= 2)

  return (
    <View style={{ gap: space[4] }}>
      {overlaps.length > 0 ? (
        <View style={{ gap: space[2] }}>
          <Text variant="label" tone="muted">
            OVERLAP BUYS (2+ WALLETS)
          </Text>
          <View style={styles.group}>
            {overlaps.slice(0, 6).map((c, i) => {
              const avgMc = c.mcs.length ? c.mcs.reduce((a, b) => a + b, 0) / c.mcs.length : null
              return (
                <Tappable
                  key={c.token.address}
                  style={[styles.watchRow, i > 0 && styles.divideTop]}
                  hoverColor={color.bg.raised}
                  onPress={() => useCoinSheet.getState().open(c.token.address, c.token)}
                >
                  <TokenBadge symbol={c.token.symbol} imageUrl={c.token.imageUrl} size={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong">{c.token.symbol}</Text>
                    <Text variant="caption" tone="muted">
                      {c.wallets.size} tracked wallets{avgMc ? ` · avg ${formatUsd(avgMc, true)} MC` : ''}
                    </Text>
                  </View>
                  <Text variant="numberSm" tone="up" style={{ fontFamily: fontFamily.display }}>
                    {formatUsd(c.buyUsd, true)}
                  </Text>
                </Tappable>
              )
            })}
          </View>
        </View>
      ) : null}

      <View style={{ gap: space[2] }}>
        <Text variant="label" tone="muted">
          MOST BOUGHT BY TRACKED WALLETS
        </Text>
        {stats.length === 0 ? (
          <Text variant="caption" tone="muted">
            No recent buys from your tracked wallets yet.
          </Text>
        ) : (
          <View style={styles.group}>
            {stats.slice(0, 10).map((c, i) => (
              <Tappable
                key={c.token.address}
                style={[styles.watchRow, i > 0 && styles.divideTop]}
                hoverColor={color.bg.raised}
                onPress={() => useCoinSheet.getState().open(c.token.address, c.token)}
              >
                <TokenBadge symbol={c.token.symbol} imageUrl={c.token.imageUrl} size={36} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="bodyStrong">{c.token.symbol}</Text>
                  <Text variant="caption" tone="muted">
                    {c.wallets.size} wallet{c.wallets.size > 1 ? 's' : ''} bought
                    {c.sellUsd > 0 ? ` · ${formatUsd(c.sellUsd, true)} sold` : ''}
                  </Text>
                </View>
                <Text variant="numberSm" style={{ fontFamily: fontFamily.display }}>
                  {formatUsd(c.buyUsd, true)}
                </Text>
              </Tappable>
            ))}
          </View>
        )}
      </View>
    </View>
  )
}

// One tracked wallet: tap row for full Profile, tap Copy pill for copy-trade rules.
function WalletRow({
  address,
  last,
  index,
  lastRow,
}: {
  address: string
  last: FeedItem | undefined
  index: number
  lastRow: boolean
}) {
  const label = useWalletLabel(address)
  const r = useTracker((s) => s.rules[address])
  const muted = useSession((s) => s.muted.includes(address))
  const p = useWalletProfile(address)
  const st = p.data?.stats['7d']
  const tag = p.data?.tags[0]?.label
  const pnl = st?.realizedUsd ?? 0
  const openRules = () => router.push({ pathname: '/tracker/[address]', params: { address } })
  return (
    <Animated.View
      entering={motion.enterUp(Math.min(index, 8))}
      style={[styles.row, lastRow && { borderBottomWidth: 0 }]}
    >
      <Tappable
        style={styles.rowTop}
        hoverColor={color.bg.raised}
        onPress={() => openWallet(address)}
        accessibilityRole="link"
        accessibilityLabel={`Open profile for ${label ?? shortAddress(address)}`}
      >
        <View>
          <Avatar seed={address} size={42} />
          {r?.on ? <View style={styles.liveDot} /> : null}
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.nameRow}>
            <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
              {label ?? shortAddress(address)}
            </Text>
            {tag ? (
              <View style={styles.tag}>
                <Text variant="caption" tone="secondary" style={{ fontSize: 11 }}>
                  {tag}
                </Text>
              </View>
            ) : null}
          </View>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {[
              label ? shortAddress(address) : null,
              p.data?.sol != null ? `${p.data.sol.toFixed(1)} SOL` : null,
              muted ? 'Muted' : null,
            ]
              .filter(Boolean)
              .join(' · ') || shortAddress(address)}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 3 }}>
          {st ? (
            <Text variant="bodyStrong" tone={pnl > 0 ? 'up' : pnl < 0 ? 'down' : 'muted'} style={styles.num}>
              {formatSignedUsd(pnl, true)}
            </Text>
          ) : p.isPending ? (
            <Skeleton width={64} height={16} />
          ) : (
            <Text variant="bodyStrong" tone="muted">
              —
            </Text>
          )}
          <Text variant="caption" tone="muted" style={styles.num}>
            {st ? `${st.winRate !== null ? formatPct(st.winRate) : '—'} win · 7d` : ' '}
          </Text>
        </View>
      </Tappable>

      <View style={styles.move}>
        {last ? (
          <Pressable
            style={styles.moveMain}
            onPress={() => useCoinSheet.getState().open(last.token.address, last.token)}
            accessibilityRole="button"
            accessibilityLabel={`Open ${last.token.symbol}`}
          >
            <TokenBadge symbol={last.token.symbol} imageUrl={last.token.imageUrl} size={20} />
            <Text variant="caption" tone={last.side === 'buy' ? 'up' : 'down'} style={styles.sideText}>
              {last.side === 'buy' ? 'Buy' : 'Sell'}
            </Text>
            <Text variant="caption" tone="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
              {last.token.symbol} · {formatUsd(last.totalUsd, true)}
            </Text>
            <Text variant="caption" tone="muted">
              {timeAgo(last.at).replace(' ago', '')}
            </Text>
          </Pressable>
        ) : (
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>
            No recent trades
          </Text>
        )}
        <Pressable
          onPress={openRules}
          hitSlop={6}
          style={[styles.ruleBtn, r?.on && styles.ruleBtnOn]}
          accessibilityRole="button"
          accessibilityLabel="Copy trade settings"
        >
          <SlidersHorizontal size={11} color={r?.on ? color.accent.on : color.text.secondary} strokeWidth={2} />
          <Text variant="caption" style={[styles.ruleBtnText, r?.on && { color: color.accent.on }]}>
            {r?.on ? `Copy ${r.mode === 'fixed' ? money(r.fixedUsd) : `${Math.round(r.matchPct * 100)}%`}` : 'Copy'}
          </Text>
        </Pressable>
      </View>
    </Animated.View>
  )
}

function CopyList({ copying, items, loading }: { copying: string[]; items: FeedItem[]; loading: boolean }) {
  const rules = useTracker((s) => s.rules)
  const feeBps = useMirraFee()
  return (
    <View style={{ gap: space[3] }}>
      <View style={styles.summary}>
        {copying.map((a) => (
          <CopyingLine key={a} address={a} />
        ))}
      </View>
      <Text variant="caption" tone="muted" align="center">
        {feeBps === null ? '' : `${feeText(feeBps)}. `}You sign each copy in your wallet.
      </Text>
      <YourCopies />
      <Text variant="label" tone="muted">
        THEIR LATEST TRADES
      </Text>
      {items.length === 0 ? (
        <Text tone="muted">{loading ? 'Loading…' : 'No trades yet.'}</Text>
      ) : (
        items
          .slice(0, 30)
          .map((f, i) => <Signal key={f.id} item={f} rulesOn={rules[f.wallet] ?? DEFAULT_RULES} index={i} />)
      )}
    </View>
  )
}

// Coins you bought by copying: live move vs your entry, and where take profit / stop loss sit.
function YourCopies() {
  const copies = useTracker((s) => s.copies)
  if (!copies.length) return null
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="label" tone="muted">
        YOUR COPIES
      </Text>
      <View style={styles.summary}>
        {copies.slice(0, 10).map((c, i) => (
          <CopyRow key={c.id} c={c} last={i === Math.min(copies.length, 10) - 1} />
        ))}
      </View>
    </View>
  )
}

function CopyRow({ c, last }: { c: Copy; last: boolean }) {
  const info = useTokenInfo(c.mint)
  const label = useWalletLabel(c.wallet)
  const rules = useCopyRules(c.wallet)
  const price = info.data?.priceUsd ?? null
  const move = price ? price / c.entryPrice - 1 : null
  const token = { address: c.mint, symbol: c.symbol, name: c.symbol, imageUrl: c.imageUrl }
  const exits = [rules.tp !== null ? `TP ${rules.tp + 1}x` : null, rules.sl !== null ? `SL −${Math.round(rules.sl * 100)}%` : null].filter(Boolean).join(' · ')
  return (
    <View style={[styles.copyLine, !last && styles.divide]}>
      <Pressable onPress={() => useCoinSheet.getState().open(c.mint, token)} accessibilityRole="button" accessibilityLabel={`Open ${c.symbol}`}>
        <TokenBadge symbol={c.symbol} imageUrl={c.imageUrl} size={32} />
      </Pressable>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {c.symbol}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {money(c.usd)} after {label ?? shortAddress(c.wallet)}
          {exits ? ` · ${exits}` : ''}
        </Text>
      </View>
      {move !== null ? (
        <Text variant="bodyStrong" tone={move >= 0 ? 'up' : 'down'} style={styles.num}>
          {move >= 0 ? '+' : '−'}
          {Math.abs(Math.round(move * 100))}%
        </Text>
      ) : null}
      <Button label="Sell" size="sm" variant="secondary" onPress={() => useTradeSheet.getState().open(token, 'sell', price)} />
    </View>
  )
}

function CopyingLine({ address }: { address: string }) {
  const label = useWalletLabel(address)
  const r = useCopyRules(address)
  const spent = useTracker((s) => spentToday(s, address))
  return (
    <Tappable
      style={styles.copyLine}
      hoverColor={color.bg.raised}
      onPress={() => router.push({ pathname: '/tracker/[address]', params: { address } })}
      accessibilityRole="button"
    >
      <Avatar seed={address} size={24} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {label ?? shortAddress(address)}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {rulesSummary(r)}
        </Text>
      </View>
      {r.dailyUsd !== null ? (
        <Text variant="caption" tone="muted">
          {money(spent)} / {money(r.dailyUsd)} today
        </Text>
      ) : null}
    </Tappable>
  )
}

function Signal({ item, rulesOn, index }: { item: FeedItem; rulesOn: typeof DEFAULT_RULES; index: number }) {
  const label = useWalletLabel(item.wallet)
  const who = label ?? shortAddress(item.wallet)
  const spent = useTracker((s) => spentToday(s, item.wallet))
  const open = useTradeSheet((s) => s.open)
  const v = judge(item, rulesOn, spent)
  const buy = item.side === 'buy'
  // Where the price is now against their entry; only the newest buys, to keep requests low.
  const info = useTokenInfo(buy && v.ok && index < 8 ? item.token.address : '')
  const t = info.data
  const nowMc = t?.supply && t.priceUsd ? t.supply * t.priceUsd : null
  const late = nowMc && item.mcUsd ? nowMc / item.mcUsd - 1 : null
  const tooLate = late !== null && rulesOn.maxLate !== null && late > rulesOn.maxLate
  const share = buy ? null : sellShare(item, rulesOn)
  const go = () => {
    if (!v.ok) return
    if (buy)
      open(item.token, 'buy', t?.priceUsd ?? null, v.usd, {
        who,
        mcUsd: item.mcUsd ?? 0,
        maxLate: rulesOn.maxLate,
        copyOf: item.wallet,
      })
    else open(item.token, 'sell', null, undefined, undefined, share)
  }
  return (
    <Animated.View entering={motion.enterUp(Math.min(index, 8))} style={[styles.signal, !v.ok && { opacity: 0.6 }]}>
      <Pressable
        style={styles.signalTop}
        onPress={() => useCoinSheet.getState().open(item.token.address, item.token)}
        accessibilityRole="button"
        accessibilityLabel={`Open ${item.token.symbol}`}
      >
        <TokenBadge symbol={item.token.symbol} imageUrl={item.token.imageUrl} size={40} />
        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.nameRow}>
            <View style={[styles.side, { backgroundColor: tint(buy ? color.pnl.up : color.pnl.down) }]}>
              <Text variant="caption" tone={buy ? 'up' : 'down'} style={styles.sideText}>
                {buy ? 'Buy' : 'Sell'}
              </Text>
            </View>
            <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
              {item.token.symbol}
            </Text>
            <Text variant="caption" tone="muted">
              {timeAgo(item.at)}
            </Text>
          </View>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {who} · {formatUsd(item.totalUsd, true)}
            {item.mcUsd ? ` at ${money(item.mcUsd)} MC` : ''}
          </Text>
        </View>
        {late !== null ? (
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <Text variant="bodyStrong" tone={tooLate ? 'down' : late <= -0.05 ? 'up' : 'secondary'} style={styles.num}>
              {late >= 0 ? '+' : '−'}
              {Math.abs(Math.round(late * 100))}%
            </Text>
            <Text variant="caption" tone="muted">
              vs their entry
            </Text>
          </View>
        ) : null}
      </Pressable>
      <View style={styles.signalFoot}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            variant="caption"
            tone={v.ok ? 'primary' : 'muted'}
            numberOfLines={1}
            style={{ fontFamily: fontFamily.medium }}
          >
            {v.ok
              ? buy
                ? `You buy ${money(v.usd)}`
                : rulesOn.sells === 'all'
                  ? 'You sell all'
                  : share !== null
                    ? `You sell ${Math.max(1, Math.round(share * 100))}% too`
                    : 'You pick how much to sell'
              : `Skipped · ${v.why}`}
          </Text>
          {tooLate ? (
            <Text variant="caption" tone="down" numberOfLines={1}>
              Over your late limit
            </Text>
          ) : null}
        </View>
        {v.ok ? (
          <Button
            label={buy ? `Copy ${money(v.usd)}` : 'Sell'}
            size="sm"
            variant={buy && !tooLate ? 'primary' : 'secondary'}
            onPress={go}
          />
        ) : null}
      </View>
    </Animated.View>
  )
}

function AddWalletSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const followMany = useSession((s) => s.followMany)
  const followed = useSession((s) => s.followed)
  const setLabel = useTracker((s) => s.setLabel)
  const [address, setAddress] = useState('')
  const [name, setName] = useState('')
  const [scanning, setScanning] = useState(false)
  const valid = isSolAddress(address)
  const already = valid && followed.includes(address.trim())

  const add = () => {
    const a = address.trim()
    followMany([a])
    if (name.trim()) setLabel(a, name)
    toast.ok('Tracking', name.trim() || shortAddress(a))
    setAddress('')
    setName('')
    onClose()
    router.push({ pathname: '/tracker/[address]', params: { address: a } })
  }

  return (
    <Sheet open={open} onClose={onClose} label="Track a wallet">
      <View style={{ gap: space[3] }}>
        <Text variant="title">Track a wallet</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={address}
            onChangeText={setAddress}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="Wallet address"
            placeholderTextColor={color.text.muted}
            style={[styles.input, { flex: 1 }]}
            accessibilityLabel="Wallet address"
          />
          <Button
            label="Paste"
            size="sm"
            variant="secondary"
            onPress={async () => {
              const t = await Clipboard.getStringAsync().catch(() => '')
              if (t) setAddress(t.trim())
            }}
          />
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {})
              setScanning(true)
            }}
            style={styles.iconBtn}
            accessibilityRole="button"
            accessibilityLabel="Scan wallet QR"
          >
            <ScanLine size={16} color={color.text.primary} strokeWidth={2} />
          </Pressable>
        </View>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={24}
          placeholder="Name (optional)"
          placeholderTextColor={color.text.muted}
          style={styles.input}
          accessibilityLabel="Wallet name"
        />
        {address && !valid ? (
          <Text variant="caption" tone="down">
            Not a Solana address
          </Text>
        ) : already ? (
          <Text variant="caption" tone="muted">
            Already tracked
          </Text>
        ) : null}
        <Button label="Track" full disabled={!valid || already} onPress={add} />
      </View>
      <QrScannerSheet
        open={scanning}
        onClose={() => setScanning(false)}
        title="Scan wallet QR"
        onAddress={(addr) => setAddress(addr)}
      />
    </Sheet>
  )
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2], marginBottom: space[1] },
  tabsLeft: { flexDirection: 'row', alignItems: 'center', gap: space[4], paddingRight: space[2] },
  tabItem: { paddingVertical: 4 },
  tabText: { fontFamily: fontFamily.medium, fontSize: 18, lineHeight: 24, letterSpacing: -0.4, color: color.text.muted },
  tabTextOn: { fontFamily: fontFamily.display, color: color.text.primary },
  listCard: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  listHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border.hairline,
  },
  listTitle: { fontFamily: fontFamily.display, fontSize: 15, color: color.text.primary },
  listMembers: { paddingVertical: space[1] },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2] + 2,
    paddingHorizontal: space[4],
    paddingVertical: space[2],
  },
  ruleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: color.bg.raised,
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  ruleBtnOn: { backgroundColor: color.accent.fill, borderColor: color.accent.fill },
  ruleBtnText: { fontFamily: fontFamily.medium, fontSize: 11, color: color.text.secondary },
  starterHero: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: space[4],
    gap: space[3],
  },
  starterIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: color.bg.raised,
    borderWidth: 1,
    borderColor: color.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starterTitle: { fontFamily: fontFamily.display, fontSize: 18, lineHeight: 23, letterSpacing: -0.3, color: color.text.primary },
  starterActions: { flexDirection: 'row', gap: space[2] },
  starterRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  divideTop: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border.hairline },
  confluenceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    paddingHorizontal: space[3] + 2,
    paddingVertical: space[3],
  },
  confTitle: { fontFamily: fontFamily.display, fontSize: 13, color: color.text.primary },
  watchRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  iconBtn: {
    width: 36,
    height: 36,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  group: { backgroundColor: color.bg.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border.hairline, overflow: 'hidden' },
  row: {
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    gap: space[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border.hairline,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  tag: { paddingHorizontal: 7, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: color.bg.raised },
  liveDot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: color.pnl.up,
    borderWidth: 2,
    borderColor: color.bg.surface,
  },
  num: { fontVariant: ['tabular-nums'] },
  move: { flexDirection: 'row', alignItems: 'center', gap: space[2], marginLeft: 42 + space[3] },
  moveMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[2] },
  side: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 6 },
  sideText: { fontFamily: fontFamily.medium, fontSize: 11 },
  hero: { backgroundColor: color.bg.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: color.border.hairline, padding: space[5], gap: space[2] },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroNum: {
    fontFamily: fontFamily.display,
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  heroStats: {
    flexDirection: 'row',
    gap: space[3],
    marginTop: space[2],
    paddingTop: space[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.onInverse.hairline,
  },
  stack: { flexDirection: 'row' },
  stackItem: { borderRadius: 13, borderWidth: 2, borderColor: color.bg.inverse },
  chipOn: {
    backgroundColor: color.accent.fill,
    paddingHorizontal: space[2],
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  summary: { backgroundColor: color.bg.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border.hairline, overflow: 'hidden' },
  copyLine: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3] },
  divide: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.hairline },
  signal: {
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: space[3] + 2,
    gap: space[3],
    borderRadius: radius.lg,
    overflow: 'hidden',
  },
  signalTop: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  signalFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border.hairline,
    paddingTop: space[3],
  },
  inputRow: { flexDirection: 'row', gap: space[2], alignItems: 'center' },
  input: {
    minHeight: 48,
    paddingHorizontal: space[3],
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
    color: color.text.primary,
    fontFamily: fontFamily.regular,
    fontSize: 16,
    borderRadius: radius.md,
  },
})
