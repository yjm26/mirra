import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { apiGet, LIVE_API } from '@/shared/lib/api';
import { mockFetch, mockPortfolio, mockTopTrades, mockTokens } from '@/shared/lib/mock';
import { MarketToken, TopTradeS } from '@/shared/market/schema';

export const homeKeys = { portfolio: ['portfolio'] as const, topTrades: ['top-trades'] as const, trending: ['trending'] as const };

// Portfolio stays sample data until a wallet is connected.
export const usePortfolio = () => useQuery({ queryKey: homeKeys.portfolio, queryFn: () => mockFetch(mockPortfolio) });

export const useTopTrades = () =>
  useQuery({
    queryKey: homeKeys.topTrades,
    queryFn: ({ signal }) => (LIVE_API ? apiGet('/top-trades', z.array(TopTradeS), signal) : mockFetch(mockTopTrades, { emptyValue: [] })),
    staleTime: 5 * 60_000,
  });

const PRICES: Record<string, [number, number]> = { BONK: [0.0000189, 0.114], WIF: [2.41, 0.062], JUP: [0.94, -0.018], POPCAT: [0.86, -0.041], COPE: [0.00042, 0.38] };
const mockTrending = (): MarketToken[] =>
  Object.values(mockTokens).map((t) => ({ token: t, priceUsd: PRICES[t.symbol]![0], change24hPct: PRICES[t.symbol]![1], volume24hUsd: null, fdvUsd: null, liquidityUsd: null, poolCreatedAt: null }));

export const useTrending = () =>
  useQuery({
    queryKey: homeKeys.trending,
    queryFn: ({ signal }) => (LIVE_API ? apiGet('/tokens/trending', z.array(MarketToken), signal) : mockFetch(mockTrending())),
    staleTime: 2 * 60_000,
  });
