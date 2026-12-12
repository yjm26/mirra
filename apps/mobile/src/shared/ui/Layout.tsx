import { Pressable, ScrollView, StyleSheet, View, type ScrollViewProps, type ViewProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { color, hitSlop, radius, screenTop, space } from '../theme';
import { Text } from './Text';

export function Screen({ children, scroll = true, ...rest }: ScrollViewProps & { scroll?: boolean }) {
  const insets = useSafeAreaInsets();
  if (!scroll) return <View style={[styles.screen, { paddingTop: insets.top + screenTop }]}>{children}</View>;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + screenTop }]}
      showsVerticalScrollIndicator={false}
      {...rest}
    >
      {children}
    </ScrollView>
  );
}

export function Header({ title, back, right }: { title: string; back?: boolean; right?: React.ReactNode }) {
  return (
    <View style={styles.header}>
      {back ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={hitSlop}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
          style={styles.back}
        >
          <ChevronLeft color={color.text.primary} size={22} strokeWidth={1.75} />
        </Pressable>
      ) : null}
      <Text variant="title" accessibilityRole="header" style={{ flex: 1 }} numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

export function Card({ style, ...rest }: ViewProps) {
  return <View style={[styles.card, style]} {...rest} />;
}

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.base },
  content: { flexGrow: 1, paddingHorizontal: space[5], paddingBottom: 120, gap: space[4] },
  header: { flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 48, marginBottom: space[1] },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: color.bg.surface, borderRadius: radius.pill },
  card: { backgroundColor: color.bg.surface, borderRadius: radius.xl, padding: space[4], gap: space[3] },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: color.border.hairline },
});
