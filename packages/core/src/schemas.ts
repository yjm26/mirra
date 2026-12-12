import { z } from 'zod';

export const SolAddress = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, 'Not a Solana address');

export const TokenRef = z.object({
  address: SolAddress,
  symbol: z.string(),
  name: z.string(),
  imageUrl: z.string().url().nullable(),
});
export type TokenRef = z.infer<typeof TokenRef>;

export const SafetyInput = z.object({
  mintAuthority: z.boolean(),
  freezeAuthority: z.boolean(),
  top10HolderPct: z.number().min(0).max(100),
  liquidityUsd: z.number().min(0),
  poolAgeHours: z.number().min(0),
  gtScore: z.number().min(0).max(100).nullable(),
  devHoldingPct: z.number().min(0).max(100).nullable().optional(),
  launchCrowdPct: z.number().min(0).max(100).nullable().optional(),
  sellerRatioH1: z.number().min(0).nullable().optional(),
});
export type SafetyInput = z.infer<typeof SafetyInput>;

export const SafetyLevel = z.enum(['safe', 'caution', 'danger']);
export type SafetyLevel = z.infer<typeof SafetyLevel>;

export const Safety = z.object({
  level: SafetyLevel,
  reasons: z.array(z.string()),
});
export type Safety = z.infer<typeof Safety>;

export const TradeSide = z.enum(['buy', 'sell']);
export type TradeSide = z.infer<typeof TradeSide>;

export const Trade = z.object({
  signature: z.string(),
  wallet: SolAddress,
  side: TradeSide,
  token: TokenRef,
  amount: z.number().positive(),
  priceUsd: z.number().nonnegative(),
  valueUsd: z.number().nonnegative(),
  timestamp: z.number().int(),
});
export type Trade = z.infer<typeof Trade>;

export const WalletSummary = z.object({
  address: SolAddress,
  label: z.string().nullable(),
  pnl30dUsd: z.number(),
  winRate: z.number().min(0).max(1),
  trades30d: z.number().int().nonnegative(),
  muted: z.boolean(),
});
export type WalletSummary = z.infer<typeof WalletSummary>;

export const Alert = z.object({
  id: z.string(),
  trade: Trade,
  walletLabel: z.string().nullable(),
  walletPnl30dUsd: z.number(),
  safety: Safety,
  isExit: z.boolean(),
});
export type Alert = z.infer<typeof Alert>;

export const Holder = z.object({
  rank: z.number().int().positive(),
  address: SolAddress,
  label: z.string().nullable(),
  percentage: z.number(),
  valueUsd: z.number(),
  realizedPnlUsd: z.number().nullable(),
  unrealizedPnlUsd: z.number().nullable(),
});
export type Holder = z.infer<typeof Holder>;

export const PnlRow = z.object({
  token: TokenRef,
  boughtUsd: z.number(),
  soldUsd: z.number(),
  realizedUsd: z.number(),
  unrealizedUsd: z.number(),
  trades: z.number().int(),
});
export type PnlRow = z.infer<typeof PnlRow>;
