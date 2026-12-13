import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import Svg, { Circle, Line, Path } from 'react-native-svg'
import * as Haptics from 'expo-haptics'
import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Minus, Plus, X } from 'lucide-react-native'
import type { TokenRef } from '@mirra/core'
import { useSession } from '@/features/session'
import { formatSignedPct, formatUsd } from '@/shared/lib/format'
import { color, fontFamily, radius, space } from '@/shared/theme'
import { Button, Sheet, Text, TokenBadge } from '@/shared/ui'
import { tokenChartQuery } from '../api'

const PRESETS = [
  { label: '−10%', mult: 0.9 },
  { label: '+10%', mult: 1.1 },
  { label: '+20%', mult: 1.2 },
  { label: '+50%', mult: 1.5 },
] as const
const STEP = 0.05
const CHART_H = 150

const cleanNum = (s: string) => s.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
// Price as a plain editable number, enough digits for tiny meme prices.
const plain = (v: number) => {
  if (v >= 1) return String(Number(v.toFixed(v >= 1000 ? 2 : 4)))
  const d = Math.min(14, Math.ceil(-Math.log10(v)) + 4)
  return v.toFixed(d).replace(/0+$/, '').replace(/\.$/, '')
}
const same = (a: number, b: number) => Math.abs(a / b - 1) < 0.001

type Mark = { value: number; up: boolean; now: boolean }

// Last 4h of price with each alert drawn as a dashed line; the one being set is solid colour.
function AlertChart({ points, price, marks }: { points: number[]; price: number; marks: Mark[] }) {
  const [w, setW] = useState(0)
  const data = points.length > 1 ? points : [price, price]
  const all = [...data, price, ...marks.map((m) => m.value)]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const span = hi - lo || hi * 0.1 || 1
  const min = lo - span * 0.12
  const max = hi + span * 0.12
  const pad = 6
  const y = (v: number) => pad + (1 - (v - min) / (max - min)) * (CHART_H - pad * 2)
  const x = (i: number) => 2 + (i / (data.length - 1)) * (w - 10)
  const path = data.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
  const end = y(data.at(-1)!)

  return (
    <View
      style={{ height: CHART_H }}
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      accessibilityRole="image"
      accessibilityLabel="Price chart with your alert lines"
    >
      {w > 0 ? (
        <Svg width={w} height={CHART_H} pointerEvents="none">
          {marks.map((m, i) => (
            <Line
              key={i}
              x1={0}
              x2={w}
              y1={y(m.value)}
              y2={y(m.value)}
              stroke={m.up ? color.pnl.up : color.pnl.down}
              strokeWidth={m.now ? 1.5 : 1}
              strokeDasharray="5 5"
              opacity={m.now ? 1 : 0.45}
            />
          ))}
          <Path
            d={path}
            stroke={color.text.primary}
            strokeWidth={2}
            fill="none"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <Circle cx={x(data.length - 1)} cy={end} r={4} fill={color.text.primary} />
        </Svg>
      ) : null}
      {w > 0
        ? marks.map((m, i) => (
            <View
              key={i}
              pointerEvents="none"
              style={[
                styles.tag,
                { top: Math.max(0, Math.min(CHART_H - 20, y(m.value) + (m.up ? -22 : 4))), opacity: m.now ? 1 : 0.6 },
              ]}
            >
              <Text style={[styles.tagText, { color: m.up ? color.pnl.up : color.pnl.down }]}>
                {m.up ? '↑' : '↓'} {formatUsd(m.value)}
              </Text>
            </View>
          ))
        : null}
    </View>
  )
}

// Set a price alert on the chart: pick a preset or step ±5%, or type a price.
export function PriceAlertSheet({
  open,
  onClose,
  token,
  priceUsd,
}: {
  open: boolean
  onClose: () => void
  token: TokenRef
  priceUsd: number | null
}) {
  const allAlerts = useSession((s) => s.priceAlerts)
  const alerts = useMemo(
    () => (allAlerts ?? []).filter((a) => a.mint === token.address && !a.triggered),
    [allAlerts, token.address],
  )
  const addAlert = useSession((s) => s.addPriceAlert)
  const removeAlert = useSession((s) => s.removePriceAlert)
  const chart = useQuery({ ...tokenChartQuery(token.address, '4h'), enabled: open })
  const [picked, setPicked] = useState<number | null>(null)
  const [text, setText] = useState<string | null>(null)

  const price = priceUsd
  const target = picked ?? (price ? price * 1.2 : null)
  const move = target && price ? target / price - 1 : 0
  const taken = target !== null && alerts.some((a) => same(a.targetPriceUsd, target))
  const valid = price !== null && target !== null && target > 0 && !same(target, price) && !taken

  const pick = (v: number) => {
    Haptics.selectionAsync().catch(() => {})
    setPicked(v)
    setText(plain(v))
  }
  const close = () => {
    setPicked(null)
    setText(null)
    onClose()
  }
  const add = () => {
    if (!valid || price === null || target === null) return
    addAlert({
      mint: token.address,
      symbol: token.symbol,
      imageUrl: token.imageUrl,
      direction: target >= price ? 'above' : 'below',
      targetPriceUsd: target,
      createdPriceUsd: price,
    })
  }

  const marks: Mark[] = price
    ? [
        ...alerts
          .filter((a) => target === null || !same(a.targetPriceUsd, target))
          .map((a) => ({ value: a.targetPriceUsd, up: a.direction === 'above', now: false })),
        ...(target ? [{ value: target, up: target >= price, now: true }] : []),
      ]
    : []

  return (
    <Sheet open={open} onClose={close} label={`Price alert for ${token.symbol}`}>
      <View style={{ gap: space[4] }}>
        <View style={styles.head}>
          <TokenBadge symbol={token.symbol} imageUrl={token.imageUrl} size={30} />
          <View style={{ flex: 1, gap: 1 }}>
            <Text style={styles.title}>Alert me at a price</Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {price !== null ? `${token.symbol} · 4h · now ${formatUsd(price)}` : 'Price unavailable right now'}
            </Text>
          </View>
        </View>

        {price !== null && target !== null ? (
          <>
            <AlertChart points={(chart.data?.points ?? []).map((p) => p.p)} price={price} marks={marks} />

            <View style={styles.stepper}>
              <Pressable
                onPress={() => pick(Math.max(price * STEP, target - price * STEP))}
                style={({ pressed }) => [styles.step, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Lower by 5%"
              >
                <Minus size={18} color={color.text.primary} strokeWidth={2} />
              </Pressable>
              <View style={styles.value}>
                <TextInput
                  value={`$${text ?? plain(target)}`}
                  onChangeText={(t) => {
                    const c = cleanNum(t)
                    setText(c)
                    const n = Number(c)
                    if (Number.isFinite(n) && n > 0) setPicked(n)
                  }}
                  keyboardType="decimal-pad"
                  style={styles.input}
                  accessibilityLabel="Alert price in USD"
                />
                <Text variant="caption" tone={taken ? 'muted' : move >= 0 ? 'up' : 'down'} style={styles.delta}>
                  {taken ? 'Already set' : `${formatSignedPct(move, 1)} from now`}
                </Text>
              </View>
              <Pressable
                onPress={() => pick(target + price * STEP)}
                style={({ pressed }) => [styles.step, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Raise by 5%"
              >
                <Plus size={18} color={color.text.primary} strokeWidth={2} />
              </Pressable>
            </View>

            <View style={styles.chips}>
              {PRESETS.map((p) => {
                const on = same(target, price * p.mult)
                return (
                  <Pressable
                    key={p.label}
                    onPress={() => pick(price * p.mult)}
                    style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, on && { color: color.accent.on }]}>{p.label}</Text>
                  </Pressable>
                )
              })}
            </View>

            <Button label="Add alert" full disabled={!valid} onPress={add} />
          </>
        ) : null}

        {alerts.length > 0 ? (
          <View style={{ gap: space[2] }}>
            <Text variant="label" tone="muted">
              ON {token.symbol.toUpperCase()} · {alerts.length}
            </Text>
            <View style={styles.list}>
              {alerts.map((a, i) => {
                const up = a.direction === 'above'
                return (
                  <View key={a.id} style={[styles.row, i > 0 && styles.rowDivide]}>
                    <View style={styles.arrow}>
                      {up ? (
                        <ArrowUp size={15} color={color.pnl.up} strokeWidth={2.2} />
                      ) : (
                        <ArrowDown size={15} color={color.pnl.down} strokeWidth={2.2} />
                      )}
                    </View>
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text style={styles.rowTitle}>
                        {up ? 'Above' : 'Below'} {formatUsd(a.targetPriceUsd)}
                      </Text>
                      <Text variant="caption" tone="muted">
                        Set at {formatUsd(a.createdPriceUsd)}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {})
                        removeAlert(a.id)
                      }}
                      hitSlop={8}
                      style={styles.del}
                      accessibilityRole="button"
                      accessibilityLabel="Remove alert"
                    >
                      <X size={15} color={color.text.muted} strokeWidth={2} />
                    </Pressable>
                  </View>
                )
              })}
            </View>
          </View>
        ) : null}

        {price === null ? <Button label="Done" variant="secondary" full onPress={close} /> : null}
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  title: {
    fontFamily: fontFamily.display,
    fontSize: 19,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: color.text.primary,
  },
  tag: {
    position: 'absolute',
    right: 0,
    height: 18,
    paddingHorizontal: 8,
    borderRadius: 9,
    backgroundColor: color.bg.raised,
    justifyContent: 'center',
  },
  tagText: { fontFamily: fontFamily.medium, fontSize: 11.5, fontVariant: ['tabular-nums'] },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  step: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: color.bg.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  value: { flex: 1, alignItems: 'center' },
  input: {
    alignSelf: 'stretch',
    minWidth: 0,
    paddingVertical: 0,
    color: color.text.primary,
    fontFamily: fontFamily.medium,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  delta: { fontFamily: fontFamily.medium, fontVariant: ['tabular-nums'] },
  chips: { flexDirection: 'row', gap: space[2] },
  chip: {
    flex: 1,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: color.bg.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: color.accent.fill },
  chipText: { fontFamily: fontFamily.medium, fontSize: 13.5, color: color.text.primary, fontVariant: ['tabular-nums'] },
  list: { backgroundColor: color.bg.raised, borderRadius: radius.lg, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  rowDivide: { borderTopWidth: 1, borderTopColor: color.bg.surface },
  arrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: color.accent.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontFamily: fontFamily.medium, fontSize: 14, color: color.text.primary, fontVariant: ['tabular-nums'] },
  del: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
})
