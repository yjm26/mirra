import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaInsetsContext, SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { isApiError } from '@/shared/lib/errors';

// Dev web: ?frame=1 fakes a phone's status bar and home indicator (used by public/phone.html).
const FRAME_INSETS = { top: 54, bottom: 34, left: 0, right: 0 };
const framed = __DEV__ && /[?&]frame=1/.test((globalThis as { location?: { search?: string } }).location?.search ?? '');

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Retry only flaky server errors, once. Offline, rate limit and 404 show their screen at once.
        retry: (count, e) => count < 1 && (!isApiError(e) || e.kind === 'server' || e.kind === 'unknown'),
        retryDelay: 1000,
      },
    },
  });
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [client] = useState(makeQueryClient);
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        {framed ? (
          <SafeAreaInsetsContext.Provider value={FRAME_INSETS}>
            <QueryClientProvider client={client}>{children}</QueryClientProvider>
          </SafeAreaInsetsContext.Provider>
        ) : (
          <QueryClientProvider client={client}>{children}</QueryClientProvider>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
