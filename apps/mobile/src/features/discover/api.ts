import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { SolAddress, type Holder, type TokenRef } from '@mirra/core';
import { apiGet, LIVE_API } from '@/shared/lib/api';
import { ApiError } from '@/shared/lib/errors';
import { mockFetch, mockHolders, mockTokens } from '@/shared/lib/mock';
import { HolderS, MarketToken, TokenRefS } from '@/shared/market/schema';

const tokens = Object.values(mockTokens);
const notFound = (n: number, e: Error) => !(e instanceof ApiError && e.kind === 'not_found') && n < 2;

export function useTrendingTokens() {
  return useQuery({
    queryKey: ['trending'],
    queryFn: async ({ signal }) => (LIVE_API ? apiGet('/tokens/trending', z.array(MarketToken), signal) : mockFetch(tokens.map((token) => ({ token, priceUsd: null, change24hPct: null, volume24hUsd: null, fdvUsd: null, liquidityUsd: null, poolCreatedAt: null })), { emptyValue: [] })),
    staleTime: 2 * 60_000,
  });
}

// Symbol or address. An address opens directly; a symbol asks CoinGecko search.
export async function findToken(query: string): Promise<TokenRef | undefined> {
  const q = query.trim();
  if (!q) return undefined;
  if (SolAddress.safeParse(q).success) return { address: q, symbol: '', name: '', imageUrl: null };
  if (!LIVE_API) return tokens.find((t) => t.symbol.toLowerCase() === q.toLowerCase());
  const hits = await apiGet(`/tokens/search?q=${encodeURIComponent(q)}`, z.array(TokenRefS)).catch(() => []);
  const want = q.toLowerCase().replace(/^\$/, '');
  return hits.find((t) => t.symbol.toLowerCase().replace(/^\$/, '') === want) ?? hits[0];
}

export function useToken(address: string) {
  return useQuery({
    queryKey: ['token', address],
    queryFn: async ({ signal }) => {
      if (!SolAddress.safeParse(address).success) throw new ApiError('not_found');
      if (LIVE_API) return (await apiGet(`/tokens/${address}`, MarketToken, signal)).token;
      const t = tokens.find((x) => x.address === address);
      if (!t) throw new ApiError('not_found');
      return mockFetch(t);
    },
    retry: notFound,
  });
}

export function useTopHolders(address: string) {
  return useQuery({
    queryKey: ['token', address, 'holders'],
    queryFn: ({ signal }): Promise<Holder[]> => (LIVE_API ? apiGet(`/tokens/${address}/holders`, z.array(HolderS), signal) : mockFetch<Holder[]>(mockHolders, { emptyValue: [] })),
    retry: notFound,
    staleTime: 5 * 60_000,
  });
}
