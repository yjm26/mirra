import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { MirraMark, Text } from '@/shared/ui';
import { color, hitSlop, space } from '@/shared/theme';

// Back · mark · Skip, shared by the onboarding steps.
export function StepHeader({ onSkip }: { onSkip?: () => void }) {
  return (
    <View style={styles.row}>
      <View style={styles.side}>
        {router.canGoBack() ? (
          <Pressable onPress={() => router.back()} hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel="Go back">
            <ChevronLeft color={color.text.secondary} size={24} strokeWidth={1.75} />
          </Pressable>
        ) : null}
      </View>
      <MirraMark size={30} />
      <View style={[styles.side, { alignItems: 'flex-end' }]}>
        {onSkip ? (
          <Pressable onPress={onSkip} hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel="Skip">
            <Text variant="bodyStrong" tone="muted">
              Skip
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 48 },
  side: { width: 64 },
});
