import type { Safety, SafetyInput } from './schemas';

// Thresholds for the safety light shown on every alert.
export const SAFETY_RULES = {
  minLiquidityUsd: 25_000,
  cautionLiquidityUsd: 100_000,
  maxTop10Pct: 60,
  cautionTop10Pct: 35,
  minPoolAgeHours: 24,
  minGtScore: 40,
} as const;

export function evaluateSafety(input: SafetyInput): Safety {
  const danger: string[] = [];
  const caution: string[] = [];
  const r = SAFETY_RULES;

  if (input.mintAuthority) danger.push('Mint authority is still live');
  if (input.freezeAuthority) danger.push('Freeze authority is still live');
  if (input.liquidityUsd < r.minLiquidityUsd) danger.push('Liquidity under $25k');
  else if (input.liquidityUsd < r.cautionLiquidityUsd) caution.push('Liquidity under $100k');
  if (input.top10HolderPct > r.maxTop10Pct) danger.push('Top 10 holders own over 60%');
  else if (input.top10HolderPct > r.cautionTop10Pct) caution.push('Top 10 holders own over 35%');
  if (input.poolAgeHours < r.minPoolAgeHours) caution.push('Pool is under 24 hours old');
  if (input.gtScore !== null && input.gtScore < r.minGtScore) caution.push('Low trust score');

  if (danger.length) return { level: 'danger', reasons: [...danger, ...caution] };
  if (caution.length) return { level: 'caution', reasons: caution };
  return { level: 'safe', reasons: [] };
}
