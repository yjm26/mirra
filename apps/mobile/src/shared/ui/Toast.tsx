import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInUp, FadeOutUp, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, X } from 'lucide-react-native';
import { create } from 'zustand';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Text } from './Text';

type Toast = { id: number; title: string; body?: string; tone: 'ok' | 'error' };
const useToasts = create<{ list: Toast[]; push: (t: Omit<Toast, 'id'>) => void; drop: (id: number) => void }>((set) => ({
  list: [],
  push: (t) => set((s) => ({ list: [...s.list.slice(-1), { ...t, id: Date.now() + Math.random() }] })),
  drop: (id) => set((s) => ({ list: s.list.filter((x) => x.id !== id) })),
}));

// Each outcome toast buzzes on the same frame it shows: success or error.
const buzz = (t: Haptics.NotificationFeedbackType) => {
  if (Platform.OS !== 'web') Haptics.notificationAsync(t).catch(() => {});
};

export const toast = {
  ok: (title: string, body?: string) => (buzz(Haptics.NotificationFeedbackType.Success), useToasts.getState().push({ title, body, tone: 'ok' })),
  error: (title: string, body?: string) => (buzz(Haptics.NotificationFeedbackType.Error), useToasts.getState().push({ title, body, tone: 'error' })),
};

const SHOW_MS = 3200;

// One short pill: title, then the detail in grey on the same line. Tap to close.
function Item({ t }: { t: Toast }) {
  const drop = useToasts((s) => s.drop);
  useEffect(() => {
    const id = setTimeout(() => drop(t.id), t.tone === 'error' ? SHOW_MS + 1500 : SHOW_MS);
    return () => clearTimeout(id);
  }, [t.id, t.tone, drop]);
  const ok = t.tone === 'ok';
  const tint = ok ? color.pnl.up : color.pnl.down;
  const Icon = ok ? Check : X;
  return (
    <Animated.View entering={FadeInUp.duration(220)} exiting={FadeOutUp.duration(180)} layout={LinearTransition.duration(200)} style={styles.row}>
      <Pressable onPress={() => drop(t.id)} style={styles.pill} accessibilityRole="alert" accessibilityLiveRegion="polite" accessibilityLabel={t.body ? `${t.title}. ${t.body}` : t.title}>
        <View style={[styles.icon, { backgroundColor: `${tint}24` }]}>
          <Icon size={14} color={tint} strokeWidth={2.6} />
        </View>
        <Text style={styles.text} numberOfLines={2}>
          <Text style={styles.title}>{t.title}</Text>
          {t.body ? (
            <Text style={styles.body} tone="muted">
              {'  '}
              {t.body}
            </Text>
          ) : null}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

// Mount once at the root, above sheets. Children (the alert card) sit under the pills.
export function Toaster({ children }: { children?: ReactNode }) {
  const list = useToasts((s) => s.list);
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + space[2] }]}>
      {list.map((t) => (
        <Item key={t.id} t={t} />
      ))}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: space[3], right: space[3], zIndex: 1001, alignItems: 'center', gap: space[2] },
  row: { maxWidth: '100%' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2] + 2,
    paddingLeft: space[2],
    paddingRight: space[4],
    paddingVertical: space[2],
    minHeight: 42,
    borderRadius: radius.pill,
    backgroundColor: color.bg.raised,
    borderWidth: 1,
    borderColor: color.border.strong,
    shadowColor: '#000',
    shadowOpacity: color.dark ? 0.45 : 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  icon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  text: { flexShrink: 1, fontVariant: ['tabular-nums'] },
  title: { fontFamily: fontFamily.medium, fontSize: 14, lineHeight: 19, color: color.text.primary },
  body: { fontFamily: fontFamily.regular, fontSize: 14, lineHeight: 19 },
});
