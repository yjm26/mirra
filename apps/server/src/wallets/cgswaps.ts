import type { CgTrade } from '../sources/coingecko.ts';
import { SOL, USDC, USDT, type Swap } from './parse.ts';

const QUOTE = new Set([SOL, USDC, USDT]);

// One CoinGecko trade as swap rows: a buy of the token received, a sell of the token sent.
export function tradeSwaps(t: CgTrade): Swap[] {
  const a = t.attributes;
  if (a.is_anomalous) return [];
  const ts = Date.parse(a.block_timestamp);
  const usd = Number(a.volume_in_usd);
  if (!Number.isFinite(ts) || !(usd >= 0)) return [];
  const out: Swap[] = [];
  const leg = (side: Swap['side'], mint: string, amount: number, other: string, otherAmount: number) => {
    if (QUOTE.has(mint) || !(amount > 0)) return;
    const quote = other === SOL ? 'SOL' : 'USD';
    out.push({ signature: a.tx_hash, ts, mint, side, amount, quote, quoteAmount: QUOTE.has(other) ? otherAmount : usd, usd, venue: a.pool_dex ?? null });
  };
  leg('buy', a.to_token_address, Number(a.to_token_amount), a.from_token_address, Number(a.from_token_amount));
  leg('sell', a.from_token_address, Number(a.from_token_amount), a.to_token_address, Number(a.to_token_amount));
  return out;
}
