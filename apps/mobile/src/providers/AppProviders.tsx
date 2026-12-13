import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { persistOptions, queryClient } from '@/shared/lib/queryClient';

// Dev web: ?frame=1 fakes a phone's status bar and home indicator (used by public/phone.html).
const FRAME_INSETS = { top: 54, bottom: 34, left: 0, right: 0 };
const framed = __DEV__ && /[?&]frame=1/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');

export function AppProviders({ children }: { children: React.ReactNode }) {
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
