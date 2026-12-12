import type { Safety, SafetyInput } from './schemas';

// Thresholds for the safety light shown on every alert.
export const SAFETY_RULES = {
  minLiquidityUsd: 25_000,
  cautionLiquidityUsd: 100_000,
  maxTop10Pct: 60,
  cautionTop10Pct: 35,
  minPoolAgeHours: 24,
  minGtScore: 40,
  cautionDevPct: 5,
  maxDevPct: 20,
  cautionLaunchCrowdPct: 15, // snipers + insiders among top holders
  maxLaunchCrowdPct: 30,
  cautionSellerRatio: 1.5, // sellers per buyer in the last hour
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
  const dev = input.devHoldingPct ?? null;
  if (dev !== null && dev > r.maxDevPct) danger.push(`Creator still holds ${Math.round(dev)}%`);
  else if (dev !== null && dev > r.cautionDevPct) caution.push(`Creator still holds ${Math.round(dev)}%`);
  const crowd = input.launchCrowdPct ?? null;
  if (crowd !== null && crowd > r.maxLaunchCrowdPct) danger.push(`Snipers and insiders hold ${Math.round(crowd)}%`);
  else if (crowd !== null && crowd > r.cautionLaunchCrowdPct) caution.push(`Snipers and insiders hold ${Math.round(crowd)}%`);
  const ratio = input.sellerRatioH1 ?? null;
  if (ratio !== null && ratio > r.cautionSellerRatio) caution.push(`${ratio.toFixed(1)} sellers for every buyer in the last hour`);

  if (danger.length) return { level: 'danger', reasons: [...danger, ...caution] };
  if (caution.length) return { level: 'caution', reasons: caution };
  return { level: 'safe', reasons: [] };
}
