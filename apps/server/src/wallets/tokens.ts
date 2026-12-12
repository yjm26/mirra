import type { Db } from '../db/db.ts';
import { tokensMulti } from '../sources/coingecko.ts';
import type { TokenInfo } from './positions.ts';

const PRICE_TTL = 5 * 60_000;

type Row = { mint: string; symbol: string | null; name: string | null; image: string | null; decimals: number | null; supply: number | null; price_usd: number | null; pool_created_at: number | null; updated_at: number; liquidity_usd: number | null };

// Token info from CoinGecko, cached in SQLite; prices refresh every 5 minutes.
export async function getTokens(db: Db, mints: string[]): Promise<Map<string, TokenInfo>> {
  const uniq = [...new Set(mints)];
  const rows = new Map<string, Row>();
  const get = db.prepare('SELECT * FROM tokens WHERE mint = ?');
  for (const m of uniq) {
    const r = get.get(m) as Row | undefined;
    if (r) rows.set(m, r);
  }
  const stale = uniq.filter((m) => !rows.has(m) || Date.now() - rows.get(m)!.updated_at > PRICE_TTL);
  if (stale.length) {
    try {
      const fresh = await tokensMulti(stale);
      const put = db.prepare('INSERT OR REPLACE INTO tokens (mint, symbol, name, image, decimals, supply, price_usd, pool_created_at, updated_at, liquidity_usd) VALUES (?,?,?,?,?,?,?,?,?,?)');
      const seen = new Set<string>();
      for (const t of fresh) {
        seen.add(t.mint);
        const r: Row = { mint: t.mint, symbol: t.symbol, name: t.name, image: t.image, decimals: t.decimals, supply: t.supply, price_usd: t.priceUsd, pool_created_at: t.poolCreatedAt, updated_at: Date.now(), liquidity_usd: t.liquidityUsd };
        put.run(r.mint, r.symbol, r.name, r.image, r.decimals, r.supply, r.price_usd, r.pool_created_at, r.updated_at, r.liquidity_usd);
        rows.set(t.mint, r);
      }
      // Unknown to CoinGecko: remember for an hour so we don't ask every time.
      for (const m of stale) if (!seen.has(m) && !rows.has(m)) put.run(m, null, null, null, null, null, null, null, Date.now() + 55 * 60_000, null);
    } catch (e) {
      console.warn('token info failed, using cache', (e as Error).message);
    }
  }
  return new Map([...rows].map(([m, r]) => [m, { mint: m, symbol: r.symbol, name: r.name, image: r.image, supply: r.supply, priceUsd: r.price_usd, liquidityUsd: r.liquidity_usd, poolCreatedAt: r.pool_created_at }]));
}
