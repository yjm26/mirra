import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import { color, motion, space } from '../theme';

// Clay icons rendered in Blender (brand/lab/nav_icons.py).
const ICONS = {
  home: { active: require('../../../assets/icons/nav/home-active.png'), idle: require('../../../assets/icons/nav/home-idle.png') },
  trophy: { active: require('../../../assets/icons/nav/trophy-active.png'), idle: require('../../../assets/icons/nav/trophy-idle.png') },
  mark: { active: require('../../../assets/icons/nav/mark-active.png'), idle: require('../../../assets/icons/nav/mark-idle.png') },
  tracker: { active: require('../../../assets/icons/nav/tracker-active.png'), idle: require('../../../assets/icons/nav/tracker-idle.png') },
  profile: { active: require('../../../assets/icons/nav/profile-active.png'), idle: require('../../../assets/icons/nav/profile-idle.png') },
  search: { active: require('../../../assets/icons/nav/search-active.png'), idle: require('../../../assets/icons/nav/search-idle.png') },
} satisfies Record<string, { active: ImageSourcePropType; idle: ImageSourcePropType }>;

const TABS: Record<string, { label: string; icon: keyof typeof ICONS }> = {
  home: { label: 'Home', icon: 'home' },
  leaderboard: { label: 'Leaderboard', icon: 'trophy' },
  following: { label: 'Feed', icon: 'mark' },
  tracker: { label: 'Tracker', icon: 'tracker' },
  profile: { label: 'Profile', icon: 'profile' },
};

const ICON = 28;
// Clay icons read on light; on dark they are tinted flat.
const tint = (on: boolean) => (color.dark ? { tintColor: on ? color.text.primary : color.text.muted } : null);

// Frosted glass a shade darker than the page: blur, soft tint, hairline, top shine.
function Glass() {
  return (
    <>
      <BlurView intensity={40} tint={color.dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.smoke]} />
      <View style={styles.shine} />
    </>
  );
}

function NavIcon({ name, on }: { name: keyof typeof ICONS; on: boolean }) {
  const t = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    t.value = withTiming(on ? 1 : 0, { duration: motion.duration.base, easing: motion.easeOut });
  }, [on, t]);
  const activeStyle = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 0.92 + t.value * 0.08 }] }));
  const idleStyle = useAnimatedStyle(() => ({ opacity: 1 - t.value, transform: [{ scale: 0.92 + t.value * 0.08 }] }));
  return (
    <View style={styles.icon}>
      <Animated.View style={[StyleSheet.absoluteFill, idleStyle]}>
        <Image source={ICONS[name].idle} style={[styles.img, tint(false)]} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, activeStyle]}>
        <Image source={ICONS[name].active} style={[styles.img, tint(true)]} />
      </Animated.View>
    </View>
  );
}

// Floating pill nav: Home · Leaderboard · Feed · Tracker · Profile, search on its own.
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, space[3]) }]} pointerEvents="box-none">
      <View style={styles.bar} accessibilityRole="tablist">
        <Glass />
        {state.routes.map((route, i) => {
          const tab = TABS[route.name];
          if (!tab) return null;
          const on = state.index === i;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={tab.label}
              style={[styles.item, on && styles.itemOn]}
              onPress={() => {
                if (on) return;
                Haptics.selectionAsync().catch(() => {});
                navigateToTab(route.key);
              }}
            >
              <NavIcon name={tab.icon} on={on} />
            </Pressable>
          );
        })}
      </View>
      <Pressable style={styles.search} onPress={() => router.push('/discover')} accessibilityRole="button" accessibilityLabel="Search tokens and wallets">
        <Glass />
        <Image source={ICONS.search.idle} style={[styles.img, tint(false)]} />
      </Pressable>
    </View>
  );
}

const SIZE = 60;
const GLASS = color.dark
  ? { smoke: 'rgba(28,28,30,0.72)', edge: 'rgba(255,255,255,0.08)', shine: 'rgba(255,255,255,0.12)', on: 'rgba(255,255,255,0.12)' }
  : { smoke: 'rgba(228,232,236,0.62)', edge: 'rgba(17,20,24,0.08)', shine: 'rgba(255,255,255,0.9)', on: 'rgba(17,20,24,0.07)' };
const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: space[4], right: space[4], flexDirection: 'row', gap: space[2], alignItems: 'center' },
  bar: {
    flex: 1,
    height: SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: GLASS.edge,
    borderRadius: SIZE / 2,
  },
  smoke: { backgroundColor: GLASS.smoke },
  shine: { position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: GLASS.shine },
  item: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  itemOn: { backgroundColor: GLASS.on },
  icon: { width: ICON, height: ICON },
  img: { width: ICON, height: ICON },
  search: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, overflow: 'hidden', borderWidth: 1, borderColor: GLASS.edge, alignItems: 'center', justifyContent: 'center' },
});
