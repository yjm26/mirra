import { config } from '../config.ts';
import type { Db } from '../db/db.ts';
import { getJson } from '../sources/fetch.ts';
import { signatures } from '../sources/helius.ts';
import { cached } from '../market/market.ts';
import { freshShare, TREND, type Age } from './score.ts';

const headers = { 'x-cg-pro-api-key': config.cgKey, accept: 'application/json' };

// One history read per wallet: up to 1000 signatures. Fewer means we saw its first transaction.
async function walletAge(db: Db, wallet: string): Promise<Age> {
  const row = db.prepare('SELECT first_ts, old FROM wallet_age WHERE wallet = ?').get(wallet) as { first_ts: number | null; old: number } | undefined;
  if (row) return { firstTs: row.first_ts, old: !!row.old };
  const sigs = await signatures(wallet);
  const times = sigs.map((s) => s.blockTime).filter((t): t is number => !!t);
  const oldest = times.length ? Math.min(...times) * 1000 : null;
  const complete = sigs.length < 1000;
  const old = !complete && oldest !== null && oldest < Date.now() - TREND.freshDays * 86_400_000;
  const age: Age = { firstTs: complete ? oldest : null, old };
  // A full history or a clearly old wallet never changes; a busy new one is read again later.
  if (complete || old) db.prepare('INSERT OR REPLACE INTO wallet_age VALUES (?,?,?,?)').run(wallet, age.firstTs, old ? 1 : 0, Date.now());
  return age;
}

type PoolTrade = { attributes: { kind: string; tx_from_address: string } };

// Share of a pool's latest buyers whose wallet is under a week old.
export function freshPct(db: Db, pool: string) {
  return cached(`fresh:${pool}`, 15 * 60_000, async () => {
    const r = await getJson<{ data: PoolTrade[] }>(`${config.cgBase}/onchain/networks/solana/pools/${pool}/trades`, { headers });
    const buyers = [...new Set(r.data.filter((t) => t.attributes.kind === 'buy').map((t) => t.attributes.tx_from_address))].slice(0, TREND.sample);
    // A wallet we could not read is left out, not counted as old; none read means no figure.
    const ages: Age[] = [];
    for (const w of buyers) {
      const a = await walletAge(db, w).catch(() => null);
      if (a) ages.push(a);
    }
    if (buyers.length && !ages.length) throw new Error('fresh: no wallet ages');
    return { pct: freshShare(ages), sampled: ages.length };
  });
}
