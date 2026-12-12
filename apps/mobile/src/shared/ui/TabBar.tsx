import { useEffect } from 'react';
import { Image, Pressable, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import * as Haptics from 'expo-haptics';
import { color, motion, space } from '../theme';

// Clay icons rendered in Blender (brand/lab/nav_icons.py).
const ICONS = {
  home: { active: require('../../../assets/icons/nav/home-active.png'), idle: require('../../../assets/icons/nav/home-idle.png') },
  trophy: { active: require('../../../assets/icons/nav/trophy-active.png'), idle: require('../../../assets/icons/nav/trophy-idle.png') },
  mark: { active: require('../../../assets/icons/nav/mark-active.png'), idle: require('../../../assets/icons/nav/mark-idle.png') },
  bell: { active: require('../../../assets/icons/nav/bell-active.png'), idle: require('../../../assets/icons/nav/bell-idle.png') },
  profile: { active: require('../../../assets/icons/nav/profile-active.png'), idle: require('../../../assets/icons/nav/profile-idle.png') },
  search: { active: require('../../../assets/icons/nav/search-active.png'), idle: require('../../../assets/icons/nav/search-idle.png') },
} satisfies Record<string, { active: ImageSourcePropType; idle: ImageSourcePropType }>;

const TABS: Record<string, { label: string; icon: keyof typeof ICONS }> = {
  home: { label: 'Home', icon: 'home' },
  leaderboard: { label: 'Leaderboard', icon: 'trophy' },
  following: { label: 'Feed', icon: 'mark' },
  alerts: { label: 'Alerts', icon: 'bell' },
  profile: { label: 'Profile', icon: 'profile' },
};

const ICON = 28;
// Clay renders read on light grounds; dark palettes tint them flat.
const tint = (on: boolean) => (color.dark ? { tintColor: on ? color.accent.on : color.text.muted } : null);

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

// Floating pill nav: Home · Leaderboard · Feed · Alerts · Profile, search on its own.
export function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { bottom: Math.max(insets.bottom, space[3]) }]} pointerEvents="box-none">
      <View style={styles.bar} accessibilityRole="tablist">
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
        <Image source={ICONS.search.idle} style={[styles.img, tint(false)]} />
      </Pressable>
    </View>
  );
}

const SIZE = 60;
const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: space[4], right: space[4], flexDirection: 'row', gap: space[2], alignItems: 'center' },
  bar: {
    flex: 1,
    height: SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  item: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  itemOn: { backgroundColor: color.dark ? color.accent.fill : color.accent.soft },
  icon: { width: ICON, height: ICON },
  img: { width: ICON, height: ICON },
  search: { width: SIZE, height: SIZE, backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline, alignItems: 'center', justifyContent: 'center' },
});
