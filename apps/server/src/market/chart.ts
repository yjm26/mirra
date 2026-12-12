import { config } from '../config.ts';
import { getJson } from '../sources/fetch.ts';
import { cached, token } from './market.ts';

// Price chart from CoinGecko OHLCV on the token's top pool. Close prices only.
export type Tf = 'live' | '1h' | '4h' | 'all';
type Spec = { frame: 'minute' | 'hour' | 'day'; aggregate: number; limit: number };

function spec(tf: Tf, ageMs: number | null): Spec {
  if (tf === 'live') return { frame: 'minute', aggregate: 1, limit: 30 };
  if (tf === '1h') return { frame: 'minute', aggregate: 1, limit: 60 };
  if (tf === '4h') return { frame: 'minute', aggregate: 5, limit: 48 };
  const day = 86_400_000;
  if (ageMs !== null && ageMs < 2 * day) return { frame: 'minute', aggregate: 15, limit: 200 };
  if (ageMs !== null && ageMs < 60 * day) return { frame: 'hour', aggregate: 4, limit: 400 };
  return { frame: 'day', aggregate: 1, limit: 1000 };
}

export function chart(mint: string, tf: Tf) {
  return cached(`chart:${mint}:${tf}`, tf === 'all' ? 10 * 60_000 : tf === 'live' ? 10_000 : 60_000, async () => {
    const t = await token(mint);
    if (!t.pool) return { points: [] as { t: number; p: number; o: number; h: number; l: number }[] };
    const s = spec(tf, t.poolCreatedAt ? Date.now() - t.poolCreatedAt : null);
    const r = await getJson<{ data: { attributes: { ohlcv_list: number[][] } } }>(
      `${config.cgBase}/onchain/networks/solana/pools/${t.pool}/ohlcv/${s.frame}?aggregate=${s.aggregate}&limit=${s.limit}&currency=usd&token=${mint}`,
      { headers: { 'x-cg-pro-api-key': config.cgKey, accept: 'application/json' } },
    );
    const points = r.data.attributes.ohlcv_list.map((c) => ({ t: c[0]! * 1000, o: c[1]!, h: c[2]!, l: c[3]!, p: c[4]! })).sort((a, b) => a.t - b.t);
    return { points };
  });
}
