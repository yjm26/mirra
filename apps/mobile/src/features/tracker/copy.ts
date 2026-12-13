import { formatUsd } from '@/shared/lib/format';
import type { FeedItem } from '@/features/following/api';
import type { CopyRules } from './store';

// Whole dollars under $1K ($50), compact above ($2.5K).
export const money = (v: number): string => (v >= 1000 ? formatUsd(v, true) : `$${Math.round(v)}`);

// Your size for one of their buys.
export function copySize(r: CopyRules, theirUsd: number) {
  if (r.mode === 'fixed') return r.fixedUsd;
  return Math.min(r.maxUsd, Math.max(1, Math.round(theirUsd * r.matchPct)));
}

// Moving into cash is not a trade worth copying.
const QUOTES = new Set(['USDC', 'USDT', 'SOL', 'WSOL', 'PYUSD', 'USDS']);

export type Verdict = { ok: true; usd: number } | { ok: false; why: string };

// Whether a tracked wallet's trade passes your copy rules.
export function judge(item: FeedItem, r: CopyRules, spent: number): Verdict {
  if (QUOTES.has(item.token.symbol.toUpperCase())) return { ok: false, why: 'Stablecoin or SOL' };
  if (item.side === 'sell') return r.sells === 'keep' ? { ok: false, why: 'You keep on their sells' } : { ok: true, usd: 0 };
  if (item.totalUsd < r.minTheirUsd) return { ok: false, why: `Under ${money(r.minTheirUsd)}` };
  if (r.maxMcUsd !== null && item.mcUsd !== null && item.mcUsd > r.maxMcUsd) return { ok: false, why: `MC over ${money(r.maxMcUsd)}` };
  const usd = copySize(r, item.totalUsd);
  if (r.dailyUsd !== null && spent + usd > r.dailyUsd) return { ok: false, why: 'Daily limit reached' };
  return { ok: true, usd };
}

// Share of your coin to sell when they sell: all, or the share they sold (their trade over what they held before it).
export function sellShare(item: FeedItem, r: CopyRules): number | null {
  if (r.sells === 'all') return 1;
  if (r.sells !== 'same' || !item.position) return null;
  const before = item.totalUsd + item.position.valueUsd;
  return before > 0 ? Math.min(1, item.totalUsd / before) : null;
}

// One line that says what the rules do.
export function rulesSummary(r: CopyRules) {
  const size = r.mode === 'fixed' ? `${money(r.fixedUsd)} per buy` : `${Math.round(r.matchPct * 100)}% of their size, max ${money(r.maxUsd)}`;
  const sells = r.sells === 'same' ? 'sell when they sell' : r.sells === 'all' ? 'sell all when they sell' : 'keep on their sells';
  // != null: rules saved before TP/SL existed have them undefined.
  const exits = [r.tp != null ? `TP ${r.tp + 1}x` : null, r.sl != null ? `SL −${Math.round(r.sl * 100)}%` : null].filter(Boolean).join(' · ');
  return [size, sells, exits].filter(Boolean).join(' · ');
}

export const isSolAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());
