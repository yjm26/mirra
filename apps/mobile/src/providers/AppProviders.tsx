import { useEffect } from 'react';
import { AppState, Platform, StyleSheet, type AppStateStatus } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { persistOptions, queryClient } from '@/shared/lib/queryClient';

// Dev web: ?frame=1 fakes a phone's status bar and home indicator (used by public/phone.html).
const FRAME_INSETS = { top: 54, bottom: 34, left: 0, right: 0 };
const framed = __DEV__ && /[?&]frame=1/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');

function useQueryLifecycle() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const onAppState = (status: AppStateStatus) => {
      focusManager.setFocused(status === 'active');
    };
    const sub = AppState.addEventListener('change', onAppState);
    const unsubNet = NetInfo.addEventListener((state) => {
      onlineManager.setOnline(state.isConnected !== false);
    });
    return () => {
      sub.remove();
      unsubNet();
    };
  }, []);
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  useQueryLifecycle();
  const tree = (
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      {children}
    </PersistQueryClientProvider>
  );
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>{framed ? <SafeAreaInsetsContext.Provider value={FRAME_INSETS}>{tree}</SafeAreaInsetsContext.Provider> : tree}</SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
