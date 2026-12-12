import { label } from '../wallets/labels.ts';

// Scores one wallet's trades in a window. Pure, so tests run without keys.
const QUOTES = new Set(['So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB']);

export type Stat = { address: string; symbol: string; name: string; average_buy_price_usd: string | null };
export type Trade = { attributes: { kind: 'buy' | 'sell'; from_token_address: string; to_token_address: string; from_token_amount: string; to_token_amount: string; price_from_in_usd: string; price_to_in_usd: string; volume_in_usd: string; is_anomalous: boolean } };

export type PeriodRow = { address: string; label: string | null; pnlUsd: number; volumeUsd: number; trades: number; tokens: number; winRate: number; best: { symbol: string; name: string; mint: string; pnlUsd: number } | null; partial: boolean };

export function scoreWallet(address: string, list: Trade[], basis: Map<string, Stat>, partial = false): PeriodRow {
  const per = new Map<string, { pnl: number; buyUsd: number; buyQty: number; sells: { qty: number; price: number }[] }>();
  let volume = 0;
  let count = 0;
  for (const { attributes: t } of list) {
    if (t.is_anomalous) continue;
    const buy = t.kind === 'buy';
    const mint = buy ? t.to_token_address : t.from_token_address;
    if (QUOTES.has(mint)) continue;
    const qty = Number(buy ? t.to_token_amount : t.from_token_amount);
    const price = Number(buy ? t.price_to_in_usd : t.price_from_in_usd);
    if (!(qty > 0) || !(price > 0)) continue;
    const p = per.get(mint) ?? { pnl: 0, buyUsd: 0, buyQty: 0, sells: [] };
    if (buy) {
      p.buyUsd += qty * price;
      p.buyQty += qty;
    } else p.sells.push({ qty, price });
    per.set(mint, p);
    volume += Number(t.volume_in_usd) || qty * price;
    count++;
  }
  let pnl = 0;
  let wins = 0;
  let scored = 0;
  let best: PeriodRow['best'] = null;
  for (const [mint, p] of per) {
    if (!p.sells.length) continue;
    const avg = Number(basis.get(mint)?.average_buy_price_usd) || (p.buyQty ? p.buyUsd / p.buyQty : 0);
    if (!avg) continue;
    p.pnl = p.sells.reduce((s, x) => s + x.qty * (x.price - avg), 0);
    pnl += p.pnl;
    scored++;
    if (p.pnl > 0) wins++;
    if (!best || p.pnl > best.pnlUsd) best = { symbol: basis.get(mint)?.symbol ?? mint.slice(0, 4), name: basis.get(mint)?.name ?? '', mint, pnlUsd: p.pnl };
  }
  return { address, label: label(address), pnlUsd: pnl, volumeUsd: volume, trades: count, tokens: scored, winRate: scored ? wins / scored : 0, best, partial };
}

