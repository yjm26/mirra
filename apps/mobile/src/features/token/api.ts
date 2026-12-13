import { queryOptions, useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { SolAddress } from '@mirra/core';
import { apiGet, LIVE_API } from '@/shared/lib/api';
import { mockFetch } from '@/shared/lib/mock';
import { ApiError } from '@/shared/lib/errors';
import { MarketToken, TokenRefS } from '@/shared/market/schema';

export type Tf = 'live' | '1h' | '4h' | 'all';

const check = (a: string) => {
  if (!SolAddress.safeParse(a).success) throw new ApiError('not_found');
};
const retry = (n: number, e: Error) => !(e instanceof ApiError && e.kind === 'not_found') && n < 2;

export const TokenInfo = MarketToken.extend({ supply: z.number().nullable().optional(), capIsFdv: z.boolean().optional() });
export const Chart = z.object({ points: z.array(z.object({ t: z.number(), p: z.number(), o: z.number().optional(), h: z.number().optional(), l: z.number().optional() })) });

const Tag = z.object({ id: z.enum(['dev', 'insider', 'sniper', 'early', 'whale', 'exchange', 'pool']), label: z.string(), reason: z.string() });
export type HolderTag = z.infer<typeof Tag>;
export const TaggedHolders = z.object({
  holders: z.array(
    z.object({
      rank: z.number(),
      address: z.string(),
      label: z.string().nullable(),
      percentage: z.number(),
      valueUsd: z.number(),
      realizedPnlUsd: z.number().nullable(),
      unrealizedPnlUsd: z.number().nullable(),
      entryMcUsd: z.number().nullable(),
      tags: z.array(Tag),
    }),
  ),
  summary: z.object({ top10Pct: z.number(), sniperPct: z.number(), insiderPct: z.number(), earlyPct: z.number() }),
  launch: z.object({ at: z.number(), scannedUntil: z.number(), trades: z.number() }).nullable(),
  pending: z.boolean(),
  launchSkipped: z.boolean().optional(),
});
export type TaggedHolders = z.infer<typeof TaggedHolders>;

export const WalletToken = z.object({
  token: TokenRefS,
  priceUsd: z.number().nullable(),
  position: z
    .object({
      qty: z.number(),
      valueUsd: z.number(),
      investedUsd: z.number(),
      avgEntryUsd: z.number().nullable(),
      realizedUsd: z.number(),
      unrealizedUsd: z.number(),
      pnlUsd: z.number(),
      roi: z.number().nullable(),
      open: z.boolean(),
    })
    .nullable(),
  trades: z.array(z.object({ id: z.string(), side: z.enum(['buy', 'sell']), usd: z.number(), amount: z.number(), at: z.number(), mcUsd: z.number().nullable() })),
});
export type WalletToken = z.infer<typeof WalletToken>;

export const tokenInfoQuery = (address: string) =>
  queryOptions({ queryKey: ['token', address], queryFn: ({ signal }) => (check(address), apiGet(`/tokens/${address}`, TokenInfo, signal)), retry, staleTime: 60_000 });

export function useTokenInfo(address: string) {
  return useQuery({ ...tokenInfoQuery(address), enabled: !!address });
}

const TokenSocials = z.object({ website: z.string().nullable(), twitter: z.string().nullable(), telegram: z.string().nullable() });
export type TokenSocials = z.infer<typeof TokenSocials>;

export function useTokenSocials(address: string) {
  return useQuery({
    queryKey: ['token', address, 'socials'],
    enabled: !!address && SolAddress.safeParse(address).success,
    queryFn: ({ signal }) => apiGet(`/tokens/${address}/socials`, TokenSocials, signal),
    staleTime: 15 * 60_000,
    retry: false,
  });
}

export const DEFAULT_TF: Tf = '4h';
export const tokenChartQuery = (address: string, tf: Tf) =>
  queryOptions({ queryKey: ['token', address, 'chart', tf], queryFn: ({ signal }) => apiGet(`/tokens/${address}/chart?tf=${tf}`, Chart, signal), retry, staleTime: tf === 'live' ? 5_000 : 30_000 });

export function useTokenChart(address: string, tf: Tf) {
  return useQuery({
    ...tokenChartQuery(address, tf),
    placeholderData: (prev) => prev,
    refetchInterval: tf === 'live' ? 10_000 : tf === '1h' ? 30_000 : 120_000,
  });
}

export const holdersQuery = (address: string) =>
  queryOptions({ queryKey: ['token', address, 'holders'], queryFn: ({ signal }) => apiGet(`/tokens/${address}/holders`, TaggedHolders, signal), retry, staleTime: 60_000 });

// Launch tags arrive a little later on a first look, so poll until the server says they are ready.
export function useTaggedHolders(address: string) {
  return useQuery({ ...holdersQuery(address), refetchInterval: (q) => (q.state.data?.pending ? 5_000 : false) });
}

export function useWalletToken(wallet: string, mint: string) {
  return useQuery({ queryKey: ['wallet', wallet, 'token', mint], queryFn: ({ signal }) => (check(wallet), check(mint), apiGet(`/wallets/${wallet}/tokens/${mint}`, WalletToken, signal)), retry });
}

const Balance = z.object({ sol: z.number(), qty: z.number(), solUsd: z.number().nullable() });
export function useBalance(wallet: string | null, mint: string | null) {
  return useQuery({
    queryKey: ['wallet', wallet, 'balance', mint],
    enabled: !!wallet && !!mint && SolAddress.safeParse(wallet).success,
    queryFn: ({ signal }) => apiGet(`/wallets/${wallet}/balance?mint=${mint}`, Balance, signal),
    staleTime: 15_000,
  });
}

export const SafetyFacts = z.object({
  mintAuthority: z.boolean(),
  freezeAuthority: z.boolean(),
  top10HolderPct: z.number(),
  holdersCount: z.number().nullable(),
  holdersChange24hPct: z.number().nullable().optional(),
  liquidityUsd: z.number(),
  poolAgeHours: z.number(),
  gtScore: z.number().nullable(),
  verified: z.boolean(),
  devAddress: z.string().nullable(),
  devHoldingPct: z.number().nullable(),
  launchCrowdPct: z.number().nullable(),
  sellerRatioH1: z.number().nullable(),
  buyersH1: z.number().nullable(),
  sellersH1: z.number().nullable(),
});
export type SafetyFacts = z.infer<typeof SafetyFacts>;

export const safetyQuery = (address: string) =>
  queryOptions({ queryKey: ['token', address, 'safety'], queryFn: ({ signal }) => (check(address), apiGet(`/tokens/${address}/safety`, SafetyFacts, signal)), retry, staleTime: 60_000 });

export function useTokenSafety(address: string) {
  return useQuery(safetyQuery(address));
}

export const TokenConfluence = z.object({
  holders: z.array(
    z.object({
      wallet: z.string(),
      status: z.enum(['holding', 'exited']),
      buys: z.number(),
      sells: z.number(),
      totalBuyUsd: z.number(),
      avgEntryUsd: z.number().nullable(),
      pnlUsd: z.number(),
      roi: z.number().nullable(),
      lastAt: z.number(),
    }),
  ),
  holdingCount: z.number(),
  exitedCount: z.number(),
  avgEntryUsd: z.number().nullable(),
  totalBuyUsd: z.number(),
  currentPriceUsd: z.number().nullable(),
});
export type TokenConfluence = z.infer<typeof TokenConfluence>;

export function useTokenConfluence(address: string, wallets: string[]) {
  const key = [...wallets].sort().join(',');
  return useQuery({
    queryKey: ['token', address, 'confluence', key],
    enabled: LIVE_API && !!address && wallets.length > 0 && SolAddress.safeParse(address).success,
    queryFn: ({ signal }) => apiGet(`/tokens/${address}/confluence?wallets=${encodeURIComponent(key)}`, TokenConfluence, signal),
    staleTime: 60_000,
    retry: false,
  });
}

// Mirra fee in bps, set on the server (0 = none).
const Config = z.object({ feeBps: z.number() });
export function useMirraFee() {
  const q = useQuery({
    queryKey: ['config'],
    queryFn: ({ signal }) => (LIVE_API ? apiGet('/config', Config, signal) : mockFetch({ feeBps: 50 })),
    staleTime: 10 * 60_000,
  });
  return q.data?.feeBps ?? null;
}
export const feeText = (bps: number) => (bps > 0 ? `${+(bps / 100).toFixed(2)}% Mirra fee` : 'No Mirra fee');
