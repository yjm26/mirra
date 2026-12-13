import { useEffect, useMemo } from 'react'
import { PanResponder, Platform, Pressable, StyleSheet, View } from 'react-native'
import * as Haptics from 'expo-haptics'
import Animated, {
  FadeInUp,
  FadeOutUp,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { color, fontFamily, radius, space } from '@/shared/theme'
import { Text, TokenBadge } from '@/shared/ui'
import { act } from './actions'
import { useInApp, type InAppAlert } from './inApp'

const SHOW_MS = 6000

// One alert card: coin, what happened, one button. Swipe up or wait to close; tap opens it.
function Card({ a }: { a: InAppAlert }) {
  const drop = useInApp((s) => s.drop)
  const y = useSharedValue(0)
  const d = a.data

  useEffect(() => {
    if (Platform.OS !== 'web')
      (d.danger
        ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
        : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
      ).catch(() => {})
    const id = setTimeout(() => drop(a.id), SHOW_MS)
    return () => clearTimeout(id)
  }, [a.id, d.danger, drop])

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_e, g) => {
          y.set(g.dy < 0 ? g.dy : g.dy * 0.15)
        },
        onPanResponderRelease: (_e, g) => {
          if (g.dy < -24 || g.vy < -0.4) {
            y.set(withTiming(-160, { duration: 160 }))
            setTimeout(() => drop(a.id), 150)
          } else y.set(withSpring(0, { damping: 22, stiffness: 280 }))
        },
        onPanResponderTerminate: () => {
          y.set(withSpring(0, { damping: 22, stiffness: 280 }))
        },
      }),
    [a.id, drop, y],
  )
  const drag = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }))

  const go = (action: string) => {
    drop(a.id)
    act(action, d)
  }
  const danger = !!d.danger
  const plain = d.cta === 'sell'

  return (
    <Animated.View
      entering={FadeInUp.duration(240)}
      exiting={FadeOutUp.duration(180)}
      layout={LinearTransition.duration(200)}
      style={styles.wrap}
    >
      <Animated.View style={drag} {...pan.panHandlers}>
        <View style={styles.card}>
        <Pressable
          onPress={() => go('open')}
          style={styles.open}
          accessibilityRole="button"
          accessibilityLiveRegion="polite"
          accessibilityLabel={`${a.title}. ${a.line}`}
        >
          <View>
            <TokenBadge symbol={d.symbol ?? 'M'} imageUrl={d.imageUrl} size={38} />
            {danger ? <View style={styles.dot} /> : null}
          </View>
          <View style={styles.mid}>
            <Text style={styles.title} numberOfLines={1}>
              {a.title}
            </Text>
            <Text style={styles.line} tone="muted" numberOfLines={1}>
              {a.line}
            </Text>
          </View>
        </Pressable>
        {d.cta && d.cta !== 'open' ? (
          <Pressable
            onPress={() => go(d.cta!)}
            hitSlop={6}
            style={({ pressed }) => [
              styles.cta,
              plain ? styles.ctaPlain : styles.ctaMain,
              pressed && { opacity: 0.75 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={d.ctaLabel}
          >
            <Text
              style={[
                styles.ctaText,
                { color: plain ? (danger ? color.pnl.down : color.text.primary) : color.accent.on },
              ]}
            >
              {d.ctaLabel ?? 'Open'}
            </Text>
          </Pressable>
        ) : null}
      </View>
      </Animated.View>
    </Animated.View>
  )
}

// Shows the oldest waiting alert; the next one comes in when it closes.
export function AlertCards() {
  const first = useInApp((s) => s.list[0])
  return first ? <Card key={first.id} a={first} /> : null
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'stretch' },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[3],
    borderRadius: radius.xl,
    backgroundColor: color.bg.raised,
    borderWidth: 1,
    borderColor: color.border.strong,
    shadowColor: '#000',
    shadowOpacity: color.dark ? 0.45 : 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  open: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: space[3] },
  dot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: color.pnl.down,
    borderWidth: 2,
    borderColor: color.bg.raised,
  },
  mid: { flex: 1, minWidth: 0, gap: 1 },
  title: {
    fontFamily: fontFamily.medium,
    fontSize: 14.5,
    lineHeight: 20,
    color: color.text.primary,
    fontVariant: ['tabular-nums'],
  },
  line: { fontFamily: fontFamily.regular, fontSize: 12.5, lineHeight: 17, fontVariant: ['tabular-nums'] },
  cta: { height: 34, paddingHorizontal: 14, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  ctaMain: { backgroundColor: color.accent.fill },
  ctaPlain: { backgroundColor: color.accent.soft },
  ctaText: { fontFamily: fontFamily.medium, fontSize: 13.5, fontVariant: ['tabular-nums'] },
})
