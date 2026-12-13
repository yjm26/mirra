import { config } from '../config.ts';
import type { Db } from '../db/db.ts';
import { cached, trending, type Duration } from '../market/market.ts';
import { getJson } from '../sources/fetch.ts';
import { smartBuys } from '../market/periodPnl.ts';
import { tokenInfo } from '../market/safety.ts';
import { freshPct } from './fresh.ts';
import { mindshare } from './score.ts';

// Trending coins with CoinGecko stats plus Mirra's own signals. Slow signals (fresh wallets,
// smart wallets) fill in from the background and are null until ready.
const ready = new Map<string, { pct: number | null; sampled: number }>();
let smart: Map<string, number> | null = null;
let warming = false;

async function warm(db: Db, pools: string[]) {
  if (warming) return;
  warming = true;
  try {
    smartBuys().then((m) => (smart = m)).catch((e: Error) => console.warn('smart buys', e.message));
    for (const p of pools) {
      try {
        ready.set(p, await freshPct(db, p));
      } catch (e) {
        console.warn('fresh', p.slice(0, 6), (e as Error).message);
      }
    }
  } finally {
    warming = false;
  }
}

// Rank among the Solana pools people search most on CoinGecko right now (1 = most searched; the API gives 10 pools max).
function searchRanks() {
  return cached('searched', 5 * 60_000, async () => {
    type P = { attributes: { trending_rank: number }; relationships: { network: { data: { id: string } }; base_token: { data: { id: string } } } };
    const r = await getJson<{ data: P[] }>(`${config.cgBase}/onchain/pools/trending_search?pools=10`, { headers: { 'x-cg-pro-api-key': config.cgKey, accept: 'application/json' } });
    const ranks = new Map<string, number>();
    const sol = r.data.filter((p) => p.relationships.network.data.id === 'solana').sort((a, b) => a.attributes.trending_rank - b.attributes.trending_rank);
    for (const p of sol) {
      const mint = p.relationships.base_token.data.id.replace(/^solana_/, '');
      if (!ranks.has(mint)) ranks.set(mint, ranks.size + 1);
    }
    return ranks;
  });
}

export async function richTrending(db: Db, duration: Duration = '24h') {
  const list = (await trending(duration)).slice(0, 20);
  const [infos, searched] = await Promise.all([
    Promise.all(list.map((t) => tokenInfo(t.token.address).catch(() => null))),
    searchRanks().catch(() => new Map<string, number>()),
  ]);
  const share = mindshare(list.map((t) => t.win.tx?.buyers ?? null));
  void warm(db, list.flatMap((t) => (t.pool ? [t.pool] : [])));
  return list.map((t, i) => {
    const info = infos[i];
    const fresh = t.pool ? ready.get(t.pool) : undefined;
    return {
      ...t,
      holders: info?.holders?.count ?? null,
      top10Pct: info?.holders?.distribution_percentage?.top_10 ? Number(info.holders.distribution_percentage.top_10) : null,
      mindsharePct: share[i] ?? null,
      smartWallets: smart ? (smart.get(t.token.address) ?? 0) : null,
      freshPct: fresh?.pct ?? null,
      freshSampled: fresh?.sampled ?? 0,
      searchRank: searched.get(t.token.address) ?? null,
    };
  });
}
