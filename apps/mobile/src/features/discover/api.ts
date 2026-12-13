import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { SolAddress, type Holder, type TokenRef } from '@mirra/core';
import { apiGet, LIVE_API } from '@/shared/lib/api';
import { ApiError } from '@/shared/lib/errors';
import { mockFetch, mockHolders, mockTokens } from '@/shared/lib/mock';
import { HolderS, MarketToken, TokenRefS } from '@/shared/market/schema';

const tokens = Object.values(mockTokens);
const notFound = (n: number, e: Error) => !(e instanceof ApiError && e.kind === 'not_found') && n < 2;

// Trending coins with CoinGecko stats and Mirra's signals (mindshare, smart and fresh wallets).
const Tx = z.object({ buys: z.number(), sells: z.number(), buyers: z.number(), sellers: z.number() });
export type Duration = '5m' | '1h' | '6h' | '24h';

export const RichToken = MarketToken.extend({
  capIsFdv: z.boolean(),
  change1hPct: z.number().nullable(),
  tx24: Tx.nullable(),
  holders: z.number().nullable(),
  top10Pct: z.number().nullable(),
  mindsharePct: z.number().nullable(),
  smartWallets: z.number().nullable(),
  freshPct: z.number().nullable(),
  searchRank: z.number().nullable().optional(), // rank among Solana pools most searched on CoinGecko
  win: z.object({ changePct: z.number().nullable(), volumeUsd: z.number().nullable(), tx: Tx.nullable() }),
});
export type RichToken = z.infer<typeof RichToken>;

const blank = { capIsFdv: false, change1hPct: null, tx24: null, holders: null, top10Pct: null, mindsharePct: null, smartWallets: null, freshPct: null, win: { changePct: null, volumeUsd: null, tx: null }, priceUsd: null, change24hPct: null, volume24hUsd: null, fdvUsd: null, liquidityUsd: null, poolCreatedAt: null };

export function useTrendingTokens(duration: Duration = '24h') {
  return useQuery({
    queryKey: ['trending', 'rich', duration],
    queryFn: async ({ signal }): Promise<RichToken[]> => (LIVE_API ? apiGet(`/tokens/trending/rich?d=${duration}`, z.array(RichToken), signal) : mockFetch(tokens.map((token) => ({ token, ...blank })), { emptyValue: [] })),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
    // Fresh and smart wallets fill in on the server a little later.
    refetchInterval: (q) => (q.state.data?.some((t) => t.freshPct === null || t.smartWallets === null) ? 20_000 : 120_000),
  });
}

// Newly launched Solana pools (/onchain/networks/solana/new_pools).
export function useNewPools(enabled = true) {
  return useQuery({
    queryKey: ['tokens', 'new'],
    queryFn: ({ signal }) => (LIVE_API ? apiGet('/tokens/new', z.array(MarketToken), signal) : mockFetch([] as MarketToken[], { emptyValue: [] })),
    enabled,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });
}

// Megafilter pools matching the user's Settings rules (/onchain/pools/megafilter).
export function useScreenedPools(minLiqUsd: number | null, minAgeHours: number | null, enabled = true) {
  return useQuery({
    queryKey: ['tokens', 'screen', minLiqUsd ?? 0, minAgeHours ?? 0],
    queryFn: ({ signal }) => {
      if (!LIVE_API) return mockFetch([] as MarketToken[], { emptyValue: [] });
      const q = new URLSearchParams();
      if (minLiqUsd) q.set('minLiq', String(minLiqUsd));
      if (minAgeHours) q.set('minAge', String(minAgeHours));
      return apiGet(`/tokens/screen?${q}`, z.array(MarketToken), signal);
    },
    enabled,
    staleTime: 90_000,
    placeholderData: (prev) => prev,
  });
}

export const NarrativeToken = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  imageUrl: z.string().nullable(),
  priceUsd: z.number().nullable(),
  marketCapUsd: z.number().nullable(),
  change24hPct: z.number().nullable(),
  spark: z.array(z.number()),
  mint: z.string().nullable(),
});
export const NarrativeSector = z.object({
  id: z.string(),
  label: z.string(),
  avgChange24hPct: z.number().nullable(),
  topGainer: z.object({ symbol: z.string(), change24hPct: z.number() }).nullable(),
  tokens: z.array(NarrativeToken),
});
export type NarrativeSector = z.infer<typeof NarrativeSector>;

// Solana sector rotation powered by CoinGecko categories (/markets/narratives).
export function useNarratives(enabled = true) {
  return useQuery({
    queryKey: ['markets', 'narratives'],
    queryFn: ({ signal }) => (LIVE_API ? apiGet('/markets/narratives', z.array(NarrativeSector), signal) : mockFetch([] as NarrativeSector[], { emptyValue: [] })),
    enabled,
    staleTime: 5 * 60_000,
    placeholderData: (prev) => prev,
  });
}

// Symbol or address. An address opens directly; a symbol asks CoinGecko search.
const ResolvedS = z.object({ kind: z.enum(['token', 'wallet']), address: z.string() });
export type Resolved = z.infer<typeof ResolvedS>;

// Coin, pool (gives its coin) or wallet. Falls back to the guess when the server can't tell.
export async function resolveAddress(address: string, guess: Resolved['kind'] = 'token'): Promise<Resolved> {
  if (!LIVE_API) return { kind: tokens.some((t) => t.address === address) ? 'token' : 'wallet', address };
  return apiGet(`/resolve/${address}`, ResolvedS).catch(() => ({ kind: guess, address }));
}

export async function findToken(query: string): Promise<TokenRef | undefined> {
  const q = query.trim();
  if (!q) return undefined;
  if (SolAddress.safeParse(q).success) {
    const r = await resolveAddress(q);
    return r.kind === 'token' ? { address: r.address, symbol: '', name: '', imageUrl: null } : undefined;
  }
  if (!LIVE_API) return tokens.find((t) => t.symbol.toLowerCase() === q.toLowerCase());
  const hits = await apiGet(`/tokens/search?q=${encodeURIComponent(q)}`, z.array(TokenRefS)).catch(() => []);
  const want = q.toLowerCase().replace(/^\$/, '');
  return hits.find((t) => t.symbol.toLowerCase().replace(/^\$/, '') === want) ?? hits[0];
}

// Live matches while typing in search.
export function useTokenSearch(q: string) {
  return useQuery({
    queryKey: ['tokens', 'search', q],
    enabled: LIVE_API && q.length >= 2,
    staleTime: 60_000,
    queryFn: ({ signal }) => apiGet(`/tokens/search?q=${encodeURIComponent(q)}`, z.array(TokenRefS), signal),
  });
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
