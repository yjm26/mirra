import { z } from 'zod';

// Shapes the server sends for market data (CoinGecko on-chain).
export const TokenRefS = z.object({ address: z.string(), symbol: z.string(), name: z.string(), imageUrl: z.string().nullable() });
export const MarketToken = z.object({
  token: TokenRefS,
  priceUsd: z.number().nullable(),
  change24hPct: z.number().nullable(),
  volume24hUsd: z.number().nullable(),
  fdvUsd: z.number().nullable(),
  liquidityUsd: z.number().nullable(),
  poolCreatedAt: z.number().nullable(),
});
export type MarketToken = z.infer<typeof MarketToken>;

export const BoardRow = z.object({
  address: z.string(),
  label: z.string().nullable(),
  realizedUsd: z.number(),
  unrealizedUsd: z.number(),
  tokens: z.number(),
  winRate: z.number(),
  trades: z.number(),
  best: z.object({ token: TokenRefS, realizedUsd: z.number() }),
});

export const TopTradeS = z.object({ id: z.string(), trader: z.string(), traderAddress: z.string(), token: TokenRefS, open: z.boolean(), pnlUsd: z.number() });

export const HolderS = z.object({
  rank: z.number(),
  address: z.string(),
  label: z.string().nullable(),
  percentage: z.number(),
  valueUsd: z.number(),
  realizedPnlUsd: z.number().nullable(),
  unrealizedPnlUsd: z.number().nullable(),
});
