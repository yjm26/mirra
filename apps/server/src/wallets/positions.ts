import type { Swap } from './parse.ts';

export type TokenInfo = { mint: string; symbol: string | null; name: string | null; image: string | null; supply: number | null; priceUsd: number | null; liquidityUsd: number | null; poolCreatedAt: number | null };
export type Position = {
  mint: string;
  firstBuyAt: number | null;
  lastTradeAt: number;
  lastSellAt: number | null;
  buys: number;
  sells: number;
  boughtUsd: number;
  soldUsd: number;
  qty: number;
  costLeft: number;
  realizedUsd: number;
  realizedEvents: { ts: number; usd: number }[];
  entryMcUsd: number | null;
  secsAfterLaunch: number | null;
  closed: boolean;
  holdMins: number | null;
  roi: number | null;
  unrealizedUsd: number;
  // sold tokens bought before the history we have: PnL unknown
  partial: boolean;
};

// Average-cost positions per token from the wallet's swaps (oldest first).
export function buildPositions(swaps: Swap[], tokens: Map<string, TokenInfo>, now = Date.now()): Position[] {
  const by = new Map<string, Swap[]>();
  for (const s of [...swaps].sort((a, b) => a.ts - b.ts)) by.set(s.mint, [...(by.get(s.mint) ?? []), s]);

  return [...by].map(([mint, list]) => {
    const info = tokens.get(mint);
    let qty = 0;
    let maxQty = 0;
    let cost = 0;
    let realized = 0;
    let partial = false;
    const p: Position = { mint, firstBuyAt: null, lastTradeAt: list.at(-1)!.ts, lastSellAt: null, buys: 0, sells: 0, boughtUsd: 0, soldUsd: 0, qty: 0, costLeft: 0, realizedUsd: 0, realizedEvents: [], entryMcUsd: null, secsAfterLaunch: null, closed: false, holdMins: null, roi: null, unrealizedUsd: 0, partial: false };
    for (const s of list) {
      if (s.side === 'buy') {
        p.buys++;
        p.boughtUsd += s.usd;
        if (p.firstBuyAt === null) {
          p.firstBuyAt = s.ts;
          if (info?.supply && s.amount) p.entryMcUsd = (s.usd / s.amount) * info.supply;
          if (info?.poolCreatedAt) p.secsAfterLaunch = Math.max(0, (s.ts - info.poolCreatedAt) / 1000);
        }
        qty += s.amount;
        cost += s.usd;
        maxQty = Math.max(maxQty, qty);
      } else {
        p.sells++;
        p.soldUsd += s.usd;
        p.lastSellAt = s.ts;
        if (qty <= 0) {
          partial = true;
          continue;
        }
        const part = Math.min(s.amount, qty) / qty;
        if (s.amount > qty * 1.01) partial = true;
        const r = s.usd * (Math.min(s.amount, qty) / s.amount) - cost * part;
        realized += r;
        p.realizedEvents.push({ ts: s.ts, usd: r });
        cost -= cost * part;
        qty -= Math.min(s.amount, qty);
      }
    }
    p.qty = qty;
    p.costLeft = cost;
    p.realizedUsd = realized;
    p.partial = partial && p.buys === 0;
    p.closed = p.buys > 0 && qty <= maxQty * 0.02;
    if (p.firstBuyAt !== null) p.holdMins = ((p.closed && p.lastSellAt ? p.lastSellAt : now) - p.firstBuyAt) / 60_000;
    if (p.boughtUsd > 0 && p.sells > 0) p.roi = realized / (p.boughtUsd - (p.closed ? 0 : cost));
    p.unrealizedUsd = qty > 0 ? Math.max(-cost, usableValue(info, qty) - cost) : 0;
    return p;
  });
}

// A price only counts with real liquidity behind it; spam tokens quote fake prices on empty pools.
export const MIN_LIQUIDITY_USD = 1_000;
export function usableValue(info: TokenInfo | undefined, qty: number) {
  if (!info?.priceUsd || !info.liquidityUsd || info.liquidityUsd < MIN_LIQUIDITY_USD) return 0;
  const v = qty * info.priceUsd;
  return v > info.liquidityUsd ? 0 : v;
}

export const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
