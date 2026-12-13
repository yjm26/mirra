import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, { FadeOutUp, SlideInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, X } from 'lucide-react-native';
import { create } from 'zustand';
import { color, radius, space } from '@/shared/theme';
import { Text } from './Text';

type Toast = { id: number; title: string; body?: string; tone: 'ok' | 'error' };
const useToasts = create<{ list: Toast[]; push: (t: Omit<Toast, 'id'>) => void; drop: (id: number) => void }>((set) => ({
  list: [],
  push: (t) => set((s) => ({ list: [...s.list.slice(-2), { ...t, id: Date.now() + Math.random() }] })),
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

const SHOW_MS = 3500;

function Item({ t }: { t: Toast }) {
  const drop = useToasts((s) => s.drop);
  useEffect(() => {
    const id = setTimeout(() => drop(t.id), SHOW_MS);
    return () => clearTimeout(id);
  }, [t.id, drop]);
  const Icon = t.tone === 'ok' ? Check : X;
  return (
    <Animated.View entering={SlideInUp.duration(260)} exiting={FadeOutUp.duration(200)} style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon size={18} color={t.tone === 'ok' ? color.pnl.up : color.pnl.down} strokeWidth={2} />
      <View style={{ flex: 1 }}>
        <Text variant="bodyStrong">{t.title}</Text>
        {t.body ? (
          <Text variant="caption" tone="muted">
            {t.body}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

// Mount once at the root, above sheets.
export function Toaster() {
  const list = useToasts((s) => s.list);
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + space[2] }]}>
      {list.map((t) => (
        <Item key={t.id} t={t} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: space[4], right: space[4], gap: space[2], zIndex: 1000 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3] + 2,
    borderRadius: radius.lg,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.strong,
    shadowColor: '#000',
    shadowOpacity: color.dark ? 0.35 : 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
});
