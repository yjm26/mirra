import type { CgTokenPnl } from '../sources/coingecko.ts';
import { SOL, USDC, USDT } from './parse.ts';
import { median } from './positions.ts';
import type { RangeStats } from './stats.ts';

const QUOTE = new Set([SOL, USDC, USDT]);
const num = (x: string | null | undefined) => (x === null || x === undefined ? null : Number(x));

// Token rows only: SOL and stablecoins are what trades are paid in, and CoinGecko counts their swaps as PnL.
// Tokens never bought (sent in) have no cost, so their whole sale would read as profit: left out too.
export const tokenRows = (rows: CgTokenPnl[]) => rows.filter((r) => !QUOTE.has(r.address) && r.total_buy_count > 0);

// All-time stats from CoinGecko's per-token wallet PnL (our own history covers 30 days).
// No chart: there is no all-time series, and the 30-day line under an all-time number would mislead.
export function allTimeStats(rows: CgTokenPnl[], window: RangeStats): RangeStats {
  const ts = tokenRows(rows);
  const decided = ts.filter((r) => r.total_buy_count > 0 && r.total_sell_count > 0 && (num(r.total_buy_usd) ?? 0) > 0);
  const realized = ts.reduce((a, r) => a + (num(r.realized_pnl_usd) ?? 0), 0);
  const invested = decided.reduce((a, r) => a + (num(r.total_buy_usd) ?? 0), 0);
  const rois = decided.flatMap((r) => {
    const buy = num(r.average_buy_price_usd);
    const sell = num(r.average_sell_price_usd);
    return buy && sell ? [sell / buy - 1] : [];
  });
  const dist: RangeStats['dist'] = [0, 0, 0, 0, 0];
  for (const r of rois) dist[r > 5 ? 0 : r > 2 ? 1 : r >= 0 ? 2 : r > -0.5 ? 3 : 4]++;
  return {
    realizedUsd: realized,
    roi: invested > 0 ? realized / invested : null,
    winRate: decided.length ? decided.filter((r) => (num(r.realized_pnl_usd) ?? 0) > 0).length / decided.length : null,
    unrealizedUsd: ts.reduce((a, r) => a + (num(r.unrealized_pnl_usd) ?? 0), 0),
    medianRoi: median(rois),
    avgEntryMcUsd: window.avgEntryMcUsd,
    trades: ts.reduce((a, r) => a + r.total_buy_count + r.total_sell_count, 0),
    volumeUsd: ts.reduce((a, r) => a + (num(r.total_buy_usd) ?? 0) + (num(r.total_sell_usd) ?? 0), 0),
    tokens: ts.length,
    series: [],
    dist,
  };
}

// Average buy price for a token held since before our history.
export const avgBuyUsd = (r: CgTokenPnl | undefined) => {
  const v = num(r?.average_buy_price_usd);
  return v && v > 0 ? v : null;
};
