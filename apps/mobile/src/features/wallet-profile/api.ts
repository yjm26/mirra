import { useQuery } from '@tanstack/react-query';
import { SolAddress } from '@mirra/core';
import { apiGet, LIVE_API } from '@/shared/lib/api';
import { ApiError } from '@/shared/lib/errors';
import { mockFetch } from '@/shared/lib/mock';
import { mockFeed, mockProfile, mockRelated } from './mock';
import { Related, WalletFeed, WalletProfile } from './schema';

const check = (a: string) => {
  if (!SolAddress.safeParse(a).success) throw new ApiError('not_found');
};
const retry = (n: number, e: Error) => !(e instanceof ApiError && e.kind === 'not_found') && n < 1;

// Live server when EXPO_PUBLIC_API_URL is set, sample data otherwise.
export const walletProfileQuery = (address: string) => ({
  queryKey: ['wallet', address],
  queryFn: ({ signal }: { signal: AbortSignal }) => (check(address), LIVE_API ? apiGet(`/wallets/${address}`, WalletProfile, signal) : mockFetch(mockProfile(address))),
  retry,
  staleTime: 60_000,
});

// Busy wallets come back partial while the server reads older trades: ask again until covered, for about a minute.
export function useWalletProfile(address: string) {
  return useQuery({
    ...walletProfileQuery(address),
    enabled: Boolean(address),
    refetchInterval: (q) => (q.state.data && !q.state.data.coverage.complete && !q.state.data.coverage.capped && q.state.dataUpdateCount < 15 ? 4_000 : false),
  });
}

export const walletFeedQuery = (address: string) => ({
  queryKey: ['wallet', address, 'feed'],
  queryFn: ({ signal }: { signal: AbortSignal }) => (check(address), LIVE_API ? apiGet(`/wallets/${address}/feed`, WalletFeed, signal) : mockFetch(mockFeed(address))),
  retry,
  staleTime: 15_000,
});

export function useWalletFeed(address: string, enabled = true) {
  return useQuery({ ...walletFeedQuery(address), enabled: Boolean(address) && enabled, refetchInterval: 30_000 });
}

export function useRelatedWallets(address: string, enabled = true) {
  return useQuery({
    queryKey: ['wallet', address, 'related'],
    queryFn: ({ signal }) => (check(address), LIVE_API ? apiGet(`/wallets/${address}/related`, Related, signal) : mockFetch(mockRelated(address))),
    enabled: Boolean(address) && enabled,
    retry,
    staleTime: 5 * 60_000,
  });
}
