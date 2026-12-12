import type { HeliusTx } from '../sources/helius.ts';

export const SOL = 'So11111111111111111111111111111111111111112';
export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
export const USDT = 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB';
const STABLES = new Set([USDC, USDT]);

export type Swap = { signature: string; ts: number; mint: string; side: 'buy' | 'sell'; amount: number; quote: 'SOL' | 'USD'; quoteAmount: number; usd: number; venue: string | null };
export type Transfer = { signature: string; ts: number; direction: 'in' | 'out'; counterparty: string; mint: string; amount: number };

// Helius program sources shown as a venue name; others (SYSTEM_PROGRAM, UNKNOWN) say nothing useful.
const VENUES: Record<string, string> = { PUMP_FUN: 'Pump.fun', PUMP_AMM: 'PumpSwap', RAYDIUM: 'Raydium', JUPITER: 'Jupiter', ORCA: 'Orca', METEORA: 'Meteora', PHOENIX: 'Phoenix', MOONSHOT: 'Moonshot', LIFINITY: 'Lifinity' };

// Smallest moves we count; below this it's rent, fees or dust.
const MIN_SOL = 0.002;
const MIN_USD = 0.5;

// Reads one transaction from the wallet's side: its net balance change decides buy, sell or transfer.
// Helius' own `type` is often UNKNOWN for router/bot swaps, so it is not trusted.
export function parseTx(tx: HeliusTx, wallet: string, solUsd: number): { swaps: Swap[]; transfers: Transfer[] } {
  if (tx.transactionError) return { swaps: [], transfers: [] };
  const ts = tx.timestamp * 1000;

  // Net SOL (native + wrapped), without the network fee.
  let sol = (tx.accountData.find((a) => a.account === wallet)?.nativeBalanceChange ?? 0) / 1e9;
  if (tx.feePayer === wallet) sol += tx.fee / 1e9;
  const tokens = new Map<string, number>();
  for (const a of tx.accountData)
    for (const c of a.tokenBalanceChanges)
      if (c.userAccount === wallet) tokens.set(c.mint, (tokens.get(c.mint) ?? 0) + Number(c.rawTokenAmount.tokenAmount) / 10 ** c.rawTokenAmount.decimals);
  sol += tokens.get(SOL) ?? 0;
  tokens.delete(SOL);
  let usd = 0;
  for (const m of STABLES) {
    usd += tokens.get(m) ?? 0;
    tokens.delete(m);
  }
  const moved = [...tokens].filter(([, v]) => Math.abs(v) > 0);

  // Swap: one token one way, SOL or stables the other way.
  if (moved.length === 1) {
    const [mint, amount] = moved[0]!;
    const side = amount > 0 ? 'buy' : 'sell';
    const quoteSol = side === 'buy' ? -sol : sol;
    const quoteUsd = side === 'buy' ? -usd : usd;
    if (quoteSol >= MIN_SOL || quoteUsd >= MIN_USD) {
      const bySol = quoteSol * solUsd >= quoteUsd;
      return {
        swaps: [{ signature: tx.signature, ts, mint, side, amount: Math.abs(amount), quote: bySol ? 'SOL' : 'USD', quoteAmount: bySol ? quoteSol : quoteUsd, usd: bySol ? quoteSol * solUsd : quoteUsd, venue: VENUES[tx.source] ?? null }],
        transfers: [],
      };
    }
  }
  if (moved.length > 1) return { swaps: [], transfers: [] }; // token-for-token routes: skipped for now

  // Plain transfers: SOL or tokens to or from another wallet.
  const transfers: Transfer[] = [];
  const add = (direction: 'in' | 'out', counterparty: string, mint: string, amount: number) => {
    if (!counterparty || counterparty === wallet) return;
    const t = transfers.find((x) => x.counterparty === counterparty && x.mint === mint && x.direction === direction);
    if (t) t.amount += amount;
    else transfers.push({ signature: tx.signature, ts, direction, counterparty, mint, amount });
  };
  for (const n of tx.nativeTransfers) {
    const amt = n.amount / 1e9;
    if (amt < MIN_SOL) continue;
    if (n.toUserAccount === wallet) add('in', n.fromUserAccount, SOL, amt);
    else if (n.fromUserAccount === wallet) add('out', n.toUserAccount, SOL, amt);
  }
  for (const t of tx.tokenTransfers) {
    if (t.mint === SOL || !t.tokenAmount) continue;
    if (t.toUserAccount === wallet) add('in', t.fromUserAccount, t.mint, t.tokenAmount);
    else if (t.fromUserAccount === wallet) add('out', t.toUserAccount, t.mint, t.tokenAmount);
  }
  return { swaps: [], transfers };
}
