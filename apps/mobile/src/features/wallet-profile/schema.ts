import { z } from 'zod';

// Shapes of the server's /wallets endpoints (apps/server/src/wallets/profile.ts, related.ts).
const Token = z.object({ address: z.string(), symbol: z.string(), name: z.string(), imageUrl: z.string().nullable() });

export const Tag = z.object({ id: z.string(), label: z.string(), reason: z.string() });

export const RangeStats = z.object({
  realizedUsd: z.number(),
  roi: z.number().nullable(),
  winRate: z.number().nullable(),
  unrealizedUsd: z.number(),
  medianRoi: z.number().nullable(),
  avgEntryMcUsd: z.number().nullable(),
  trades: z.number(),
  volumeUsd: z.number(),
  tokens: z.number(),
  series: z.array(z.object({ ts: z.number(), usd: z.number() })),
  dist: z.tuple([z.number(), z.number(), z.number(), z.number(), z.number()]),
});

export const WalletProfile = z.object({
  address: z.string(),
  firstSeen: z.number().nullable(),
  coverage: z.object({ from: z.number().nullable(), complete: z.boolean(), capped: z.boolean().optional(), transactions: z.number(), syncedAt: z.number().nullable() }),
  sol: z.number().nullable(),
  solUsd: z.number().nullable(),
  portfolioUsd: z.number(),
  // Seeker Genesis Token member number when the wallet owns a Seeker phone.
  seeker: z.number().nullable().optional(),
  tags: z.array(Tag),
  copyScore: z.number().nullable(),
  avgHoldMins: z.number().nullable(),
  // all: all-time (CoinGecko wallet PnL); null when we only know 30 days, and the tab is hidden.
  stats: z.object({ '24h': RangeStats, '7d': RangeStats, '30d': RangeStats, all: RangeStats.nullable() }),
  topTokens: z.array(z.object({ token: Token, pnlUsd: z.number(), roi: z.number().nullable(), unrealizedUsd: z.number(), open: z.boolean() })),
  holdings: z.array(
    z.object({
      token: Token,
      amount: z.number(),
      valueUsd: z.number(),
      supplyPct: z.number().nullable(),
      costUsd: z.number().nullable().optional(),
      pnlUsd: z.number().nullable().optional(),
      avgEntryMcUsd: z.number().nullable().optional(),
      mcUsd: z.number().nullable().optional(),
    }),
  ),
});

export const WalletTrade = z.object({
  id: z.string(),
  signature: z.string(),
  side: z.enum(['buy', 'sell']),
  token: Token,
  amount: z.number(),
  quote: z.enum(['SOL', 'USD']),
  quoteAmount: z.number(),
  totalUsd: z.number(),
  mcUsd: z.number().nullable(),
  holdPct: z.number().nullable(),
  venue: z.string().nullable(),
  at: z.number(),
});
export const WalletFeed = z.array(WalletTrade);

export const Related = z.object({
  funder: z.object({ address: z.string(), label: z.string().nullable(), sol: z.number().nullable(), firstSeen: z.number().nullable() }).nullable(),
  sameFunder: z.array(z.object({ address: z.string(), sol: z.number(), at: z.number() })),
  counterparties: z.array(z.object({ address: z.string(), label: z.string().nullable(), relation: z.enum(['funder', 'same_funder', 'sends_to', 'receives_from', 'both']), solIn: z.number(), solOut: z.number(), transfers: z.number(), lastAt: z.number() })),
});

export type WalletProfile = z.infer<typeof WalletProfile>;
export type WalletTrade = z.infer<typeof WalletTrade>;
export type RelatedWallets = z.infer<typeof Related>;
export type ProfileRange = '24h' | '7d' | '30d' | 'all';
