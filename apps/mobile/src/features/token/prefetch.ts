import { queryClient } from '@/shared/lib/queryClient';
import { DEFAULT_TF, holdersQuery, safetyQuery, tokenChartQuery, tokenInfoQuery } from './api';

// Start a coin's data the moment it is tapped, so the sheet opens on data, not on a spinner.
export function prefetchToken(address: string) {
  for (const q of [tokenInfoQuery(address), tokenChartQuery(address, DEFAULT_TF), holdersQuery(address), safetyQuery(address)]) {
    void queryClient.prefetchQuery(q as Parameters<typeof queryClient.prefetchQuery>[0]);
  }
}
