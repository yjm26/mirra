import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Path } from 'react-native-svg';
import { color, space } from '../theme';
import { MirraMark } from './MirraMark';

type TabKey = 'home' | 'leaderboard' | 'following' | 'tracker' | 'profile';

const TABS: Record<string, { label: string; key: TabKey }> = {
  home: { label: 'Home', key: 'home' },
  leaderboard: { label: 'Leaderboard', key: 'leaderboard' },
  following: { label: 'Feed', key: 'following' },
  tracker: { label: 'Tracker', key: 'tracker' },
  profile: { label: 'Profile', key: 'profile' },
};

const ICON = 22;
const SPRING = { damping: 24, stiffness: 380, mass: 0.8 };

// Bespoke 24x24 Mirra icon set: organic rounded geometry matched to MirraMark, filled when active, crisp stroke when idle.
function TabVector({ name, on }: { name: TabKey; on: boolean }) {
  const fg = on ? color.text.primary : color.text.muted;
  switch (name) {
    case 'home':
      return on ? (
        <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
          <Path
            d="M12 3.1c.55 0 1.08.2 1.5.56l6.75 5.8c.48.41.75 1.01.75 1.64V18.5A2.5 2.5 0 0 1 18.5 21H15a1 1 0 0 1-1-1v-4.2a2 2 0 0 0-4 0V20a1 1 0 0 1-1 1H5.5A2.5 2.5 0 0 1 3 18.5v-7.4c0-.63.27-1.23.75-1.64l6.75-5.8c.42-.36.95-.56 1.5-.56Z"
            fill={fg}
          />
        </Svg>
      ) : (
        <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 10.6L11.2 4.4a1.25 1.25 0 0 1 1.6 0L20 10.6V18.5A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5v-7.9Z"
            stroke={fg}
            strokeWidth={1.85}
            strokeLinejoin="round"
          />
          <Path d="M9.5 20v-4.5a2.5 2.5 0 0 1 5 0V20" stroke={fg} strokeWidth={1.85} strokeLinecap="round" />
        </Svg>
      );

    case 'leaderboard':
      return on ? (
        <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
          <Path
            d="M6.5 4h11a1 1 0 0 1 1 1v3.2a6.5 6.5 0 0 1-5.5 6.42V18h3a1 1 0 1 1 0 2H8a1 1 0 1 1 0-2h3v-3.38A6.5 6.5 0 0 1 5.5 8.2V5a1 1 0 0 1 1-1Z"
            fill={fg}
          />
          <Path
            d="M5.5 6H3.8A1.3 1.3 0 0 0 2.5 7.3v.9a3.3 3.3 0 0 0 3 3.28M18.5 6h1.7a1.3 1.3 0 0 1 1.3 1.3v.9a3.3 3.3 0 0 1-3 3.28"
            stroke={fg}
            strokeWidth={1.85}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      ) : (
        <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none">
          <Path d="M7 4.5h10V9a5 5 0 0 1-10 0V4.5Z" stroke={fg} strokeWidth={1.85} strokeLinejoin="round" />
          <Path d="M12 14v5M8.5 19.5h7" stroke={fg} strokeWidth={1.85} strokeLinecap="round" />
          <Path
            d="M7 6.5H4.5a1 1 0 0 0-1 1v1A3 3 0 0 0 7 11.3M17 6.5h2.5a1 1 0 0 1 1 1v1a3 3 0 0 1-3.5 2.8"
            stroke={fg}
            strokeWidth={1.85}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'following':
      return <MirraMark size={22} fill={fg} />;

    case 'tracker':
      return on ? (
        <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={8.5} stroke={fg} strokeWidth={2} />
          <Circle cx={12} cy={12} r={4.5} stroke={fg} strokeWidth={2} opacity={0.65} />
          <Circle cx={12} cy={12} r={2.2} fill={fg} />
          <Path d="M12 12L17.8 6.2" stroke={fg} strokeWidth={2.1} strokeLinecap="round" />
        </Svg>
      ) : (
        <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={8.5} stroke={fg} strokeWidth={1.8} />
          <Circle cx={12} cy={12} r={4.5} stroke={fg} strokeWidth={1.65} opacity={0.65} />
          <Circle cx={12} cy={12} r={1.6} fill={fg} />
          <Path d="M12 12L17.4 6.6" stroke={fg} strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
      );

    case 'profile':
      return on ? (
        <Svg width={ICON} height={ICON} viewBox="0 0 24 24">
          <Circle cx={12} cy={8} r={4} fill={fg} />
          <Path d="M4.5 19.6C4.5 16.2 7.8 14 12 14s7.5 2.2 7.5 5.6a1.4 1.4 0 0 1-1.4 1.4H5.9a1.4 1.4 0 0 1-1.4-1.4Z" fill={fg} />
        </Svg>
      ) : (
        <Svg width={ICON} height={ICON} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={8} r={3.6} stroke={fg} strokeWidth={1.85} />
          <Path d="M5 19.5c.6-3.1 3.4-5 7-5s6.4 1.9 7 5" stroke={fg} strokeWidth={1.85} strokeLinecap="round" />
        </Svg>
      );
  }
}

function SearchGlyph({ fg }: { fg: string }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Circle cx={11} cy={11} r={6.8} stroke={fg} strokeWidth={2} />
      <Path d="M16.2 16.2L20.5 20.5" stroke={fg} strokeWidth={2.1} strokeLinecap="round" />
    </Svg>
  );
}

function Glass() {
  return (
    <>
      <BlurView intensity={45} tint={color.dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, styles.smoke]} />
      <View style={styles.shine} />
    </>
  );
}

function NavItem({ name, label, on, onPress }: { name: TabKey; label: string; on: boolean; onPress: () => void }) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (on) {
      scale.value = withSpring(1.06, SPRING, () => {
        scale.value = withSpring(1, SPRING);
      });
    }
  }, [on, scale]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={[styles.item, on && styles.itemOn]}
      onPress={onPress}
    >
      <Animated.View style={anim}>
        <TabVector name={name} on={on} />
      </Animated.View>
    </Pressable>
  );
}

// Floating dark glass pill nav: Home · Leaderboard · Feed · Tracker · Profile + Search orb.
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
            <NavItem
              key={route.key}
              name={tab.key}
              label={tab.label}
              on={on}
              onPress={() => {
                if (on) return;
                Haptics.selectionAsync().catch(() => {});
                navigateToTab(route.key);
              }}
            />
          );
        })}
      </View>
      <Pressable
        style={({ pressed }) => [styles.search, pressed && styles.pressed]}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          router.push('/discover');
        }}
        accessibilityRole="button"
        accessibilityLabel="Search tokens and wallets"
      >
        <Glass />
        <View style={styles.searchIcon}>
          <SearchGlyph fg={color.text.primary} />
        </View>
      </Pressable>
    </View>
  );
}

const SIZE = 58;
const GLASS = color.dark
  ? { smoke: 'rgba(18, 19, 24, 0.88)', edge: 'rgba(255,255,255,0.09)', shine: 'rgba(255,255,255,0.07)', on: 'rgba(255,255,255,0.12)' }
  : { smoke: 'rgba(255,255,255,0.86)', edge: 'rgba(17,20,24,0.08)', shine: 'rgba(255,255,255,0.9)', on: 'rgba(17,20,24,0.07)' };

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
  item: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  itemOn: { backgroundColor: GLASS.on },
  search: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: GLASS.edge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchIcon: { zIndex: 2, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.95 }] },
});
