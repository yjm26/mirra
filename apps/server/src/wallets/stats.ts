import type { Swap } from './parse.ts';
import { median, type Position } from './positions.ts';

export type RangeKey = '24h' | '7d' | '30d' | 'all';
export type RangeStats = {
  realizedUsd: number;
  roi: number | null;
  winRate: number | null;
  unrealizedUsd: number;
  medianRoi: number | null;
  avgEntryMcUsd: number | null;
  trades: number;
  volumeUsd: number;
  tokens: number;
  series: { ts: number; usd: number }[];
  // tokens per ROI bucket: >500%, 200–500%, 0–200%, 0 to −50%, < −50%
  dist: [number, number, number, number, number];
};

// Positions that count for win rate: we saw the buy and at least one sell.
export const decided = (ps: Position[]) => ps.filter((p) => !p.partial && p.buys > 0 && p.sells > 0 && p.roi !== null);

export function rangeStats(positions: Position[], swaps: Swap[], days: number, now = Date.now()): RangeStats {
  const since = now - days * 86_400_000;
  const ps = positions.filter((p) => p.lastTradeAt >= since);
  const d = decided(ps);
  const events = ps.flatMap((p) => p.realizedEvents.filter((e) => e.ts >= since)).sort((a, b) => a.ts - b.ts);
  let run = 0;
  const series = [{ ts: since, usd: 0 }, ...events.map((e) => ({ ts: e.ts, usd: (run += e.usd) }))];
  const realized = run;
  const invested = d.reduce((a, p) => a + p.boughtUsd, 0);
  const rois = d.map((p) => p.roi!);
  const dist: RangeStats['dist'] = [0, 0, 0, 0, 0];
  for (const r of rois) dist[r > 5 ? 0 : r > 2 ? 1 : r >= 0 ? 2 : r > -0.5 ? 3 : 4]++;
  const inRange = swaps.filter((s) => s.ts >= since);
  return {
    realizedUsd: realized,
    roi: invested > 0 ? realized / invested : null,
    winRate: d.length ? d.filter((p) => p.realizedUsd > 0).length / d.length : null,
    unrealizedUsd: ps.reduce((a, p) => a + p.unrealizedUsd, 0),
    medianRoi: median(rois),
    avgEntryMcUsd: median(ps.map((p) => p.entryMcUsd).filter((x): x is number => x !== null)),
    trades: inRange.length,
    volumeUsd: inRange.reduce((a, s) => a + s.usd, 0),
    tokens: ps.length,
    series: downsample(series, 90),
    dist,
  };
}

function downsample<T>(xs: T[], n: number) {
  if (xs.length <= n) return xs;
  const step = (xs.length - 1) / (n - 1);
  return Array.from({ length: n }, (_, i) => xs[Math.round(i * step)]!);
}
