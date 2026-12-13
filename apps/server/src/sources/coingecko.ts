import { config } from '../config.ts';
import { getJson } from './fetch.ts';

// CoinGecko on-chain token data (price, supply, pool age) and SOL/USD history.
const headers = () => ({ 'x-cg-pro-api-key': config.cgKey, accept: 'application/json' });

export type CgToken = { mint: string; symbol: string | null; name: string | null; image: string | null; decimals: number | null; supply: number | null; priceUsd: number | null; liquidityUsd: number | null; poolCreatedAt: number | null };

type MultiRes = {
  data: { id: string; attributes: { address: string; symbol: string; name: string; image_url: string | null; decimals: number; normalized_total_supply?: string; total_supply?: string; price_usd: string | null; fdv_usd: string | null; total_reserve_in_usd?: string | null }; relationships?: { top_pools?: { data: { id: string }[] } } }[];
  included?: { id: string; type: string; attributes: { pool_created_at: string | null } }[];
};

// 30 tokens a call, 4 calls at a time: a wallet with 200 tokens answers in about one round trip.
export async function tokensMulti(mints: string[]): Promise<CgToken[]> {
  const out: CgToken[] = [];
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += 30) chunks.push(mints.slice(i, i + 30));
  let next = 0;
  const worker = async () => {
    while (next < chunks.length) {
      const chunk = chunks[next++]!;
      out.push(...(await multiChunk(chunk)));
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, chunks.length) }, worker));
  return out;
}

async function multiChunk(chunk: string[]): Promise<CgToken[]> {
  const out: CgToken[] = [];
  const r = await getJson<MultiRes>(`${config.cgBase}/onchain/networks/solana/tokens/multi/${chunk.join(',')}?include=top_pools`, { headers: headers() });
  const pools = new Map((r.included ?? []).filter((x) => x.type === 'pool').map((p) => [p.id, p.attributes.pool_created_at]));
  for (const d of r.data) {
    const a = d.attributes;
    const price = a.price_usd ? Number(a.price_usd) : null;
    const supply = a.normalized_total_supply ? Number(a.normalized_total_supply) : price && a.fdv_usd ? Number(a.fdv_usd) / price : null;
    const created = (d.relationships?.top_pools?.data ?? []).map((p) => pools.get(p.id)).filter((x): x is string => !!x).map((s) => Date.parse(s));
    out.push({ mint: a.address, symbol: a.symbol, name: a.name, image: a.image_url && !a.image_url.includes('missing') ? a.image_url : null, decimals: a.decimals, supply, priceUsd: price, liquidityUsd: a.total_reserve_in_usd ? Number(a.total_reserve_in_usd) : null, poolCreatedAt: created.length ? Math.min(...created) : null });
  }
  return out;
}

let solCache: { at: number; series: [number, number][] } | null = null;

// Hourly SOL/USD for the last 90 days, refreshed every 30 minutes.
export async function solUsdSeries() {
  if (solCache && Date.now() - solCache.at < 30 * 60_000) return solCache.series;
  const r = await getJson<{ prices: [number, number][] }>(`${config.cgBase}/coins/solana/market_chart?vs_currency=usd&days=90`, { headers: headers() });
  solCache = { at: Date.now(), series: r.prices };
  return r.prices;
}

export function priceAt(series: [number, number][], tsMs: number) {
  if (!series.length) return 0;
  let lo = 0;
  let hi = series.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid]![0] < tsMs) lo = mid + 1;
    else hi = mid;
  }
  return series[lo]![1];
}

// A wallet's DEX trades from CoinGecko on-chain data, newest first, 300 a page.
export type CgTrade = {
  attributes: {
    tx_hash: string;
    block_timestamp: string;
    kind: 'buy' | 'sell';
    pool_dex: string | null;
    from_token_address: string;
    to_token_address: string;
    from_token_amount: string;
    to_token_amount: string;
    volume_in_usd: string;
    is_anomalous?: boolean;
  };
};

const minute = (ms: number) => new Date(ms).toISOString().slice(0, 16);

export async function walletTrades(wallet: string, fromMs: number, toMs: number, maxPages: number) {
  const out: CgTrade[] = [];
  let cursor: string | null = null;
  // Keep a 60s safety buffer behind local clock so minor clock drift never triggers CoinGecko 400 "in the future".
  const safeTo = Math.min(toMs, Date.now() - 60_000);
  const safeFrom = Math.min(fromMs, safeTo - 60_000);
  for (let i = 0; i < maxPages; i++) {
    const q = new URLSearchParams({ from: minute(safeFrom), to: minute(safeTo), per_page: '300' });
    if (cursor) q.set('cursor', cursor);
    const r: { data: CgTrade[]; meta?: { next_cursor?: string | null } } = await getJson(`${config.cgBase}/onchain/networks/solana/wallets/${wallet}/trades?${q}`, { headers: headers() });
    out.push(...r.data);
    cursor = r.meta?.next_cursor ?? null;
    if (!cursor) return { trades: out, more: false };
  }
  return { trades: out, more: true };
}

export type CgTokenPnl = {
  address: string;
  realized_pnl_usd: string | null;
  unrealized_pnl_usd: string | null;
  average_buy_price_usd: string | null;
  average_sell_price_usd: string | null;
  total_buy_count: number;
  total_sell_count: number;
  total_buy_usd: string | null;
  total_sell_usd: string | null;
};

// Per-token all-time PnL for a wallet: the first 300 tokens, best realized first, and how many it has in all.
export async function walletPnl(wallet: string): Promise<{ totalTokens: number; rows: CgTokenPnl[] }> {
  const r = await getJson<{ data: { attributes: { total_tokens: number; token_stats: CgTokenPnl[] } } }>(`${config.cgBase}/onchain/wallets/${wallet}/pnl?networks=solana&per_page=300`, { headers: headers() });
  const rows = r.data.attributes.token_stats ?? [];
  return { totalTokens: r.data.attributes.total_tokens ?? rows.length, rows };
}
