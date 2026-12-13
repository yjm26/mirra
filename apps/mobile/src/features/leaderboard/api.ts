import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet, LIVE_API } from '@/shared/lib/api';
import { mockFetch, mockTopTraders, type TopTrader } from '@/shared/lib/mock';
import { BoardRow } from '@/shared/market/schema';

export const leaderboardKeys = { traders: ['leaderboard'] as const };

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

// Best traders across today's trending tokens (CoinGecko top traders, bots filtered on the server).
export function useTopTraders() {
  return useQuery({
    queryKey: leaderboardKeys.traders,
    queryFn: async ({ signal }): Promise<TopTrader[]> => {
      if (!LIVE_API) return mockFetch(mockTopTraders, { emptyValue: [] });
      const rows = await apiGet('/leaderboard', z.array(BoardRow), signal);
      return rows.map((r) => ({ address: r.address, name: r.label ?? short(r.address), pnlUsd: r.realizedUsd, winRate: r.winRate, trades: r.trades, best: r.best.token.symbol }));
    },
    staleTime: 5 * 60_000,
  });
}

export type Period = '24h' | '7d' | '30d';
const PeriodRow = z.object({
  address: z.string(),
  label: z.string().nullable(),
  pnlUsd: z.number(),
  trades: z.number(),
  winRate: z.number(),
  best: z.object({ symbol: z.string(), pnlUsd: z.number() }).nullable(),
});

export const periodTradersQuery = (period: Period) => ({
  queryKey: [...leaderboardKeys.traders, period] as const,
  queryFn: async ({ signal }: { signal: AbortSignal }): Promise<TopTrader[]> => {
    if (!LIVE_API) return mockFetch(mockTopTraders, { emptyValue: [] });
    const rows = await apiGet(`/leaderboard/${period}`, z.array(PeriodRow), signal);
    return rows.map((r) => ({ address: r.address, name: r.label ?? short(r.address), pnlUsd: r.pnlUsd, winRate: r.winRate, trades: r.trades, best: r.best?.symbol ?? null }));
  },
  staleTime: 5 * 60_000,
});

// PnL from each wallet's CoinGecko trades in the window, valued at its average buy price.
export function usePeriodTraders(period: Period) {
  return useQuery({
    ...periodTradersQuery(period),
    placeholderData: (prev) => prev,
  });
}
