import { StyleSheet } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CloudOff } from 'lucide-react-native';
import { useIsOffline } from '../hooks/useNetwork';
import { color, motion, radius, space } from '../theme';
import { Text } from './Text';

export function OfflineBanner() {
  const offline = useIsOffline();
  const insets = useSafeAreaInsets();
  if (!offline) return null;
  return (
    <Animated.View
      entering={motion.fadeIn}
      exiting={motion.fadeOut}
      pointerEvents="none"
      style={[styles.bar, { bottom: insets.bottom + 76 }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <CloudOff color={color.text.inverse} size={14} strokeWidth={2} />
      <Text variant="caption" tone="inverse">
        Offline · showing saved data
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 50,
    backgroundColor: color.bg.inverse,
    borderRadius: radius.pill,
    paddingVertical: space[2],
    paddingHorizontal: space[4],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
});
