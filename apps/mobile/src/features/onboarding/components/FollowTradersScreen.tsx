import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { UserCheck, UserPlus } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { usePeriodTraders, type TopTrader } from '@/features/leaderboard';
import { Avatar, Button, ListSkeleton, PnlText, QueryView, Text } from '@/shared/ui';
import { color, motion, radius, space, screenTop } from '@/shared/theme';
import { StepHeader } from './StepHeader';

const FIRST = 5;

// Top 3 start followed, like a sensible default the user can undo.
export function FollowTradersScreen() {
  const insets = useSafeAreaInsets();
  // Active wallets only: the 7-day board, so the first feed is never empty.
  const traders = usePeriodTraders('7d');
  const { followMany, finishOnboarding } = useSession();
  // null until the user touches a row: then the top 3 are the default pick.
  const [touched, setTouched] = useState<string[] | null>(null);
  const picked = touched ?? (traders.data ?? []).slice(0, 3).map((t) => t.address);
  const [all, setAll] = useState(false);

  const toggle = (a: string) => {
    Haptics.selectionAsync().catch(() => {});
    setTouched(picked.includes(a) ? picked.filter((x) => x !== a) : [...picked, a]);
  };

  const finish = (follow: boolean) => {
    if (follow) followMany(picked);
    finishOnboarding();
    router.replace('/home');
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top + screenTop, paddingBottom: insets.bottom + space[6] }]}>
      <View style={styles.pad}>
        <StepHeader onSkip={() => finish(false)} />
      </View>
      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Animated.View entering={motion.enterUp()} style={styles.head}>
          <Text variant="title" align="center">
            Track top traders
          </Text>
          <Text tone="secondary" align="center">
            Top PnL this week.
          </Text>
        </Animated.View>

        <QueryView query={traders} loading={<ListSkeleton count={5} />} isEmpty={(d) => d.length === 0}>
          {(list) => (
            <View>
              {(all ? list : list.slice(0, FIRST)).map((t, i) => (
                <TraderRow key={t.address} trader={t} rank={i + 1} followed={picked.includes(t.address)} onToggle={() => toggle(t.address)} />
              ))}
              {!all && list.length > FIRST ? (
                <Pressable style={styles.more} onPress={() => setAll(true)} accessibilityRole="button">
                  <Text variant="caption" tone="secondary" style={{ fontWeight: '500' }}>
                    Show more
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}
        </QueryView>
      </ScrollView>
      <View style={styles.pad}>
        <Button label={picked.length ? `Continue · ${picked.length} followed` : 'Continue'} full onPress={() => finish(true)} />
      </View>
    </View>
  );
}

function TraderRow({ trader, rank, followed, onToggle }: { trader: TopTrader; rank: number; followed: boolean; onToggle: () => void }) {
  return (
    <Animated.View entering={motion.enterUp(rank)} style={styles.row}>
      <Text variant="numberSm" tone={rank <= 3 ? 'primary' : 'muted'} style={styles.rank}>
        {rank}
      </Text>
      <Avatar seed={trader.address} size={48} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" numberOfLines={1} style={{ fontSize: 16 }}>
          {trader.name}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {trader.trades} trades
        </Text>
      </View>
      <PnlText variant="numberSm" value={trader.pnlUsd} compact style={{ fontSize: 16 }} />
      <Pressable
        onPress={onToggle}
        style={[styles.follow, followed ? styles.followOn : styles.followOff]}
        accessibilityRole="button"
        accessibilityState={{ selected: followed }}
        accessibilityLabel={followed ? `Stop tracking ${trader.name}` : `Track ${trader.name}`}
      >
        {followed ? <UserCheck size={18} color={color.text.secondary} strokeWidth={2} /> : <UserPlus size={18} color={color.accent.on} strokeWidth={2} />}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.base },
  pad: { paddingHorizontal: space[6] },
  scroll: { paddingHorizontal: space[6], paddingBottom: space[6] },
  head: { gap: space[2], marginTop: space[8], marginBottom: space[6] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
  rank: { width: 18 },
  follow: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  followOff: { backgroundColor: color.accent.fill, borderRadius: radius.pill },
  followOn: { backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline, borderRadius: radius.pill },
  more: { alignSelf: 'center', marginTop: space[3], paddingHorizontal: space[4], paddingVertical: space[2], borderRadius: radius.pill, backgroundColor: color.bg.surface },
});
