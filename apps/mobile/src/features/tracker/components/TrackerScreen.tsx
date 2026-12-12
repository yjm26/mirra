import { useState } from 'react'
import { Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { router } from 'expo-router'
import * as Clipboard from 'expo-clipboard'
import { useQueries } from '@tanstack/react-query'
import { ChevronRight, Plus } from 'lucide-react-native'
import { useSession } from '@/features/session'
import { useFeed, type FeedItem } from '@/features/following/api'
import { useCoinSheet, useTradeSheet } from '@/features/token'
import { useTokenInfo } from '@/features/token/api'
import { useWalletProfile, walletProfileQuery } from '@/features/wallet-profile'
import { formatPct, formatSignedUsd, formatUsd, shortAddress, timeAgo } from '@/shared/lib/format'
import { color, fontFamily, hitSlop, motion, space, radius } from '@/shared/theme'
import {
  Avatar,
  Button,
  CoinGeckoCredit,
  EmptyState,
  Screen,
  Segmented,
  Sheet,
  Skeleton,
  Tappable,
  Text,
  TokenBadge,
  toast,
} from '@/shared/ui'
import { isSolAddress, judge, money, rulesSummary } from '../copy'
import { DEFAULT_RULES, spentToday, useCopyRules, useTracker, useWalletLabel, type Copy } from '../store'

type Tab = 'wallets' | 'copy'
const tint = (hex: string) => `${hex}1F`

// Tracked wallets, their labels, and the trades your copy rules pick up.
export function TrackerScreen() {
  const followed = useSession((s) => s.followed)
  const rules = useTracker((s) => s.rules)
  const copying = followed.filter((a) => rules[a]?.on)
  const feed = useFeed('following', followed)
  const [tab, setTab] = useState<Tab>('wallets')
  const [adding, setAdding] = useState(false)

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
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'wallets', label: `Wallets ${followed.length}` },
            { value: 'copy', label: `Copy trades ${copying.length}` },
          ]}
        />
        <Pressable
          hitSlop={hitSlop}
          accessibilityRole="button"
          accessibilityLabel="Track a wallet"
          style={styles.iconBtn}
          onPress={() => setAdding(true)}
        >
          <Plus size={20} color={color.text.primary} strokeWidth={1.75} />
        </Pressable>
      </View>

      {tab === 'wallets' ? (
        followed.length === 0 ? (
          <EmptyState
            icon="users"
            fill
            title="No wallets yet"
            body="Add a wallet or pick one from the leaderboard."
            action={{ label: 'Track a wallet', onPress: () => setAdding(true) }}
            secondary={{ label: 'Open leaderboard', onPress: () => router.push('/leaderboard') }}
          />
        ) : (
          <>
            <Summary wallets={followed} copying={copying.length} />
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
          </>
        )
      ) : copying.length === 0 ? (
        <EmptyState
          icon="wallet"
          fill
          title="No copy trading yet"
          body="Turn it on for a tracked wallet."
          action={{ label: 'Pick a wallet', onPress: () => setTab('wallets') }}
        />
      ) : (
        <CopyList
          copying={copying}
          items={(feed.data ?? []).filter((f) => copying.includes(f.wallet))}
          loading={feed.isPending}
        />
      )}

      <CoinGeckoCredit />
      <AddWalletSheet open={adding} onClose={() => setAdding(false)} />
    </Screen>
  )
}

// Hero: what your tracked wallets made this week, and who led.
function Summary({ wallets, copying }: { wallets: string[]; copying: number }) {
  const qs = useQueries({ queries: wallets.map((a) => walletProfileQuery(a)) })
  const labels = useTracker((s) => s.labels)
  const loaded = qs.filter((q) => q.data)
  const total = loaded.reduce((n, q) => n + (q.data?.stats['7d'].realizedUsd ?? 0), 0)
  const best = loaded.map((q) => q.data!).sort((a, b) => b.stats['7d'].realizedUsd - a.stats['7d'].realizedUsd)[0]
  const tone = total > 0 ? 'onInverseUp' : total < 0 ? 'onInverseDown' : 'onInverse'
  return (
    <View style={styles.hero}>
      <View style={styles.heroTop}>
        <Text variant="caption" tone="onInverseMuted">
          Your wallets · 7d realized
        </Text>
        <View style={styles.stack}>
          {wallets.slice(0, 4).map((a, i) => (
            <View key={a} style={[styles.stackItem, { marginLeft: i ? -8 : 0 }]}>
              <Avatar seed={a} size={22} />
            </View>
          ))}
        </View>
      </View>
      {loaded.length === 0 && qs.some((q) => q.isPending) ? (
        <Skeleton width={180} height={40} inverse />
      ) : (
        <Text style={styles.heroNum} tone={tone}>
          {formatSignedUsd(total, Math.abs(total) >= 100_000)}
        </Text>
      )}
      <View style={styles.heroStats}>
        <HeroStat label="Tracking" value={String(wallets.length)} />
        <HeroStat label="Copying" value={String(copying)} />
        <HeroStat label="Top wallet" value={best ? (labels[best.address] ?? shortAddress(best.address)) : '—'} />
      </View>
    </View>
  )
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <Text variant="caption" tone="onInverseMuted">
        {label}
      </Text>
      <Text variant="bodyStrong" tone="onInverse" numberOfLines={1}>
        {value}
      </Text>
    </View>
  )
}

// One tracked wallet: PnL, win rate, balance, and its latest move.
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
  const go = () => router.push({ pathname: '/tracker/[address]', params: { address } })
  return (
    <Animated.View
      entering={motion.enterUp(Math.min(index, 8))}
      style={[styles.row, lastRow && { borderBottomWidth: 0 }]}
    >
      <Tappable
        style={styles.rowTop}
        hoverColor={color.bg.raised}
        onPress={go}
        accessibilityRole="button"
        accessibilityLabel={`Settings for ${label ?? shortAddress(address)}`}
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
            {p.data?.copyScore != null ? (
              <View style={[styles.tag, p.data.copyScore >= 66 && { backgroundColor: tint(color.pnl.up) }]}>
                <Text
                  variant="caption"
                  tone={p.data.copyScore >= 66 ? 'up' : 'secondary'}
                  style={{ fontSize: 11, fontFamily: fontFamily.medium }}
                >
                  Score {p.data.copyScore}
                </Text>
              </View>
            ) : null}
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
        <ChevronRight size={16} color={color.text.muted} strokeWidth={1.75} />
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
            <View style={[styles.side, { backgroundColor: tint(last.side === 'buy' ? color.pnl.up : color.pnl.down) }]}>
              <Text variant="caption" tone={last.side === 'buy' ? 'up' : 'down'} style={styles.sideText}>
                {last.side === 'buy' ? 'Buy' : 'Sell'}
              </Text>
            </View>
            <Text variant="caption" tone="secondary" numberOfLines={1} style={{ flexShrink: 1 }}>
              {last.token.symbol} · {formatUsd(last.totalUsd, true)}
              {last.mcUsd ? ` at ${formatUsd(last.mcUsd, true)}` : ''}
            </Text>
            <Text variant="caption" tone="muted">
              {timeAgo(last.at)}
            </Text>
          </Pressable>
        ) : (
          <Text variant="caption" tone="muted" style={{ flex: 1 }}>
            No recent trades
          </Text>
        )}
        {r?.on ? (
          <View style={styles.chipOn}>
            <Text variant="caption" style={{ color: color.accent.on, fontFamily: fontFamily.medium, fontSize: 11 }}>
              Copy {r.mode === 'fixed' ? money(r.fixedUsd) : `${Math.round(r.matchPct * 100)}%`}
            </Text>
          </View>
        ) : null}
      </View>
    </Animated.View>
  )
}

function CopyList({ copying, items, loading }: { copying: string[]; items: FeedItem[]; loading: boolean }) {
  const rules = useTracker((s) => s.rules)
  return (
    <View style={{ gap: space[3] }}>
      <View style={styles.summary}>
        {copying.map((a) => (
          <CopyingLine key={a} address={a} />
        ))}
      </View>
      <Text variant="caption" tone="muted" align="center">
        No Mirra fee. You sign each copy in your wallet.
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
  const go = () => {
    if (!v.ok) return
    if (buy)
      open(item.token, 'buy', t?.priceUsd ?? null, v.usd, {
        who,
        mcUsd: item.mcUsd ?? 0,
        maxLate: rulesOn.maxLate,
        copyOf: item.wallet,
      })
    else open(item.token, 'sell', null)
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
                  : 'You sell the same share'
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
    </Sheet>
  )
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  iconBtn: {
    width: 36,
    height: 36,
    backgroundColor: color.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  group: { backgroundColor: color.bg.surface, borderRadius: radius.lg, overflow: 'hidden' },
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
  hero: { backgroundColor: color.bg.inverse, borderRadius: radius.xl, padding: space[5], gap: space[2] },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroNum: {
    fontFamily: 'Switzer-Light',
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1,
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
  summary: { backgroundColor: color.bg.surface, borderRadius: radius.lg, overflow: 'hidden' },
  copyLine: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3] },
  divide: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.hairline },
  signal: {
    backgroundColor: color.bg.surface,
    padding: space[3],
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
