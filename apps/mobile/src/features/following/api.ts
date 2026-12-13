import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import type { WalletSummary } from '@mirra/core';
import { apiGet, LIVE_API } from '@/shared/lib/api';
import { mockAlerts, mockFetch, mockWallets } from '@/shared/lib/mock';
import { TokenRefS } from '@/shared/market/schema';

export const FeedItem = z.object({
  id: z.string(),
  wallet: z.string(),
  side: z.enum(['buy', 'sell']),
  token: TokenRefS,
  totalUsd: z.number(),
  mcUsd: z.number().nullable(),
  at: z.number(),
  position: z.object({ valueUsd: z.number(), pnlUsd: z.number(), open: z.boolean() }).nullable(),
});
export type FeedItem = z.infer<typeof FeedItem> & { count?: number };

// Back-to-back trades by one wallet on one coin and side become one item: amounts add up,
// time and MC come from the latest trade.
export function mergeRuns(items: FeedItem[]): FeedItem[] {
  const out: FeedItem[] = [];
  for (const it of items) {
    const last = out.at(-1);
    if (last && last.wallet === it.wallet && last.token.address === it.token.address && last.side === it.side) {
      last.totalUsd += it.totalUsd;
      last.count = (last.count ?? 1) + 1;
    } else out.push({ ...it });
  }
  return out;
}

export const followingKeys = {
  feed: (mode: string, wallets: string[]) => ['feed', mode, [...wallets].sort().join(',')] as const,
  wallets: ['following', 'wallets'] as const,
};

const mockFeed = (): FeedItem[] =>
  mockAlerts.map((a) => ({
    id: a.id,
    wallet: a.trade.wallet,
    side: a.trade.side,
    token: a.trade.token,
    totalUsd: a.trade.valueUsd,
    mcUsd: a.trade.priceUsd * 1e9,
    at: a.trade.timestamp,
    position: { valueUsd: a.trade.valueUsd * 1.3, pnlUsd: a.trade.valueUsd * 0.3, open: a.trade.side === 'buy' },
  }));

export const feedQuery = (mode: 'for_you' | 'following', followed: string[]) => ({
  queryKey: followingKeys.feed(mode, followed),
  queryFn: ({ signal }: { signal: AbortSignal }) => {
    if (!LIVE_API) return mockFetch(mode === 'following' ? mockFeed().filter((f) => followed.includes(f.wallet)) : mockFeed(), { emptyValue: [] });
    if (mode === 'following' && !followed.length) return Promise.resolve([] as FeedItem[]);
    const q = new URLSearchParams({ wallets: followed.join(','), top: mode === 'for_you' ? '1' : '0' });
    return apiGet(`/feed?${q}`, z.array(FeedItem), signal);
  },
  staleTime: 20_000,
});

// For you: top traders plus followed wallets. Following: followed wallets only.
export function useFeed(mode: 'for_you' | 'following', followed: string[]) {
  return useQuery({
    ...feedQuery(mode, followed),
    select: mergeRuns,
    placeholderData: (prev) => prev,
    refetchInterval: 30_000,
  });
}

export function useFollowedWallets() {
  return useQuery({
    queryKey: followingKeys.wallets,
    queryFn: () => mockFetch<WalletSummary[]>(mockWallets, { emptyValue: [] }),
  });
}
