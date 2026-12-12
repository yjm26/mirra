import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Button, Text, Wordmark } from '@/shared/ui';
import { color, motion, space, screenTop } from '@/shared/theme';

const SLIDES = [
  { title: 'Follow wallets that win', body: 'Pick any Solana token and see who holds it, with their real PnL.' },
  { title: 'Know the moment they move', body: 'A push the second a followed wallet buys, and again when it sells.' },
  { title: 'See what it did for you', body: 'Your own PnL for the year, every trade priced by CoinGecko.' },
] as const;

export function IntroScreen() {
  const [i, setI] = useState(0);
  const insets = useSafeAreaInsets();
  const slide = SLIDES[i]!;
  const last = i === SLIDES.length - 1;

  return (
    <View style={[styles.screen, { paddingTop: insets.top + screenTop + space[2], paddingBottom: insets.bottom + space[6] }]}>
      <Wordmark size={40} />

      <Animated.View key={i} entering={motion.enterUp()} style={styles.copy}>
        <Text variant="title">{slide.title}</Text>
        <Text tone="secondary">{slide.body}</Text>
      </Animated.View>

      <View style={styles.bottom}>
        <View style={styles.dots} accessibilityLabel={`Step ${i + 1} of ${SLIDES.length}`}>
          {SLIDES.map((_, d) => (
            <View key={d} style={[styles.dot, d === i && styles.dotOn]} />
          ))}
        </View>
        <Button label={last ? 'Get started' : 'Next'} full onPress={() => (last ? router.push('/connect') : setI(i + 1))} />
        {!last ? <Button label="Skip" variant="ghost" onPress={() => router.push('/connect')} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.base, paddingHorizontal: space[6], justifyContent: 'space-between' },
  copy: { gap: space[3] },
  bottom: { gap: space[3] },
  dots: { flexDirection: 'row', gap: space[2], marginBottom: space[2] },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.border.strong },
  dotOn: { width: 20, backgroundColor: color.text.brand },
});
