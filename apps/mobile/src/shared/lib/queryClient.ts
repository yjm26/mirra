import { QueryClient, type Query } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import Constants from 'expo-constants';
import { isApiError } from './errors';
import { storage } from './storage';

const DAY = 24 * 3_600_000;

// One client for the app, so stores and sheets can prefetch before a screen opens.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Kept a day so the saved copy below can show at once on the next launch.
      gcTime: DAY,
      // Retry only flaky server errors, once. Offline, rate limit and 404 show their screen at once.
      retry: (count, e) => count < 1 && (!isApiError(e) || e.kind === 'server' || e.kind === 'unknown'),
      retryDelay: 1000,
    },
  },
});

// Last data on disk: a cold start shows it at once, then refreshes. Balances and live charts are not
// saved, so a stale number never shows where money moves.
const skip = (q: Query) => {
  const k = q.queryKey;
  return (k[0] === 'wallet' && k[2] === 'balance') || (k[2] === 'chart' && k[3] === 'live');
};

export const persistOptions = {
  persister: createSyncStoragePersister({
    key: 'mirra.cache',
    throttleTime: 2000,
    storage: {
      getItem: (k: string) => {
        const v = storage.getItem(k);
        return typeof v === 'string' ? v : null;
      },
      setItem: (k: string, v: string) => void storage.setItem(k, v),
      removeItem: (k: string) => void storage.removeItem(k),
    },
  }),
  maxAge: DAY,
  buster: `${Constants.expoConfig?.version ?? '0'}-1`,
  dehydrateOptions: { shouldDehydrateQuery: (q: Query) => q.state.status === 'success' && !skip(q) },
};
