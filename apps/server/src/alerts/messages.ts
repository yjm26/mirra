// Push text for new trades. Pure, so it is tested without network or keys.
export type NewSwap = { wallet: string; mint: string; side: 'buy' | 'sell'; usd: number; amount: number; ts: number };
export type PushMessage = { to: string; title: string; body: string; data: { wallet: string; mint: string; side: string; symbol: string; usd: number; mcUsd: number | null }; sound: 'default'; channelId: 'trades'; categoryId: 'trade_buy' | 'trade_sell' };

export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const usd = (v: number) => (v >= 1e6 ? `$${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `$${(v / 1e3).toFixed(1)}K` : `$${v.toFixed(0)}`);

// Back-to-back trades on one coin in one round become one message.
export function buildMessages(swaps: NewSwap[], devices: { token: string; minUsd: number }[], symbol: (mint: string) => string, mc: (s: NewSwap) => number | null): PushMessage[] {
  const groups = new Map<string, NewSwap & { count: number }>();
  for (const s of swaps) {
    const k = `${s.wallet}:${s.mint}:${s.side}`;
    const g = groups.get(k);
    if (g) {
      g.usd += s.usd;
      g.amount += s.amount;
      g.count++;
      g.ts = Math.max(g.ts, s.ts);
    } else groups.set(k, { ...s, count: 1 });
  }
  const out: PushMessage[] = [];
  for (const g of groups.values()) {
    const m = mc(g);
    const title = `${short(g.wallet)} ${g.side === 'buy' ? 'bought' : 'sold'} ${symbol(g.mint)}`;
    const body = `${usd(g.usd)}${g.count > 1 ? ` in ${g.count} trades` : ''}${m ? ` at ${usd(m)} MC` : ''}`;
    for (const d of devices) if (g.usd >= d.minUsd) out.push({ to: d.token, title, body, data: { wallet: g.wallet, mint: g.mint, side: g.side, symbol: symbol(g.mint), usd: g.usd, mcUsd: m }, sound: 'default', channelId: 'trades', categoryId: g.side === 'buy' ? 'trade_buy' : 'trade_sell' });
  }
  return out;
}

