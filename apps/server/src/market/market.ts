import { config } from '../config.ts';
import { HttpError } from '../http/router.ts';
import { getJson } from '../sources/fetch.ts';
import { label } from '../wallets/labels.ts';

// Market data from CoinGecko on-chain: trending tokens, token info, holders, top traders.
const NET = 'solana';
const headers = { 'x-cg-pro-api-key': config.cgKey, accept: 'application/json' };
const cg = <T>(path: string) => getJson<T>(`${config.cgBase}/onchain/networks/${NET}${path}`, { headers });

// Small TTL cache that also shares in-flight requests.
const cache = new Map<string, { at: number; p: Promise<unknown>; done?: boolean }>();
// In-memory cache. Once a value exists, an expired hit returns it at once and refreshes behind.
export function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.p as Promise<T>;
  const p = fn().then(
    (v) => {
      cache.set(key, { at: Date.now(), p: Promise.resolve(v), done: true });
      return v;
    },
    (e: unknown) => {
      if (cache.get(key)?.p === p) {
        if (hit?.done) cache.set(key, hit);
        else cache.delete(key);
      }
      throw e;
    },
  );
  if (hit?.done) {
    cache.set(key, { ...hit, at: Date.now() });
    p.catch(() => {});
    return hit.p as Promise<T>;
  }
  cache.set(key, { at: Date.now(), p });
  return p;
}

// Put a saved value in the cache (as fresh) and read a finished one back, for snapshots across restarts.
export function seedCache(key: string, value: unknown) {
  cache.set(key, { at: Date.now(), p: Promise.resolve(value), done: true });
}
export async function peekCache(key: string): Promise<unknown> {
  const hit = cache.get(key);
  return hit?.done ? hit.p : undefined;
}

const num = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? null : Number(v));
const QUOTES = new Set(['So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB']);

export type TokenRef = { address: string; symbol: string; name: string; imageUrl: string | null };
export type MarketToken = { pool?: string; token: TokenRef; priceUsd: number | null; change24hPct: number | null; volume24hUsd: number | null; fdvUsd: number | null; liquidityUsd: number | null; poolCreatedAt: number | null };
export type Tx24 = { buys: number; sells: number; buyers: number; sellers: number };
// capIsFdv: CoinGecko had no market cap (unverified token), so the number is FDV.
export type TrendingToken = MarketToken & { capIsFdv: boolean; change1hPct: number | null; tx24: Tx24 | null; win: { changePct: number | null; volumeUsd: number | null; tx: Tx24 | null } };
export type Duration = '5m' | '1h' | '6h' | '24h';
type WinKey = 'm5' | 'h1' | 'h6' | 'h24';
const WIN: Record<Duration, WinKey> = { '5m': 'm5', '1h': 'h1', '6h': 'h6', '24h': 'h24' };
const pct = (v: string | undefined) => (num(v) === null ? null : num(v)! / 100);

type Pool = {
  id: string;
  attributes: { address: string; pool_created_at: string | null; fdv_usd: string | null; market_cap_usd: string | null; reserve_in_usd: string | null; base_token_price_usd: string | null; price_change_percentage: Partial<Record<WinKey, string>>; volume_usd: Partial<Record<WinKey, string>>; transactions?: Partial<Record<WinKey, Tx24>> };
  relationships: { base_token: { data: { id: string } } };
};
type Tok = { id: string; attributes: { address: string; symbol: string; name: string; image_url: string | null; price_usd?: string | null; fdv_usd?: string | null; market_cap_usd?: string | null; total_reserve_in_usd?: string | null; volume_usd?: { h24?: string } } };

const img = (u: string | null | undefined) => (u && !u.includes('missing') ? u : null);
const ref = (t: Tok['attributes']): TokenRef => ({ address: t.address, symbol: t.symbol, name: t.name, imageUrl: img(t.image_url) });

// CoinGecko trending for one window (5m, 1h, 6h or 24h); `win` holds that window's stats.
export function trending(duration: Duration = '24h'): Promise<TrendingToken[]> {
  return cached(`trending:${duration}`, duration === '5m' ? 60_000 : 3 * 60_000, async () => {
    const r = await cg<{ data: Pool[]; included?: Tok[] }>(`/trending_pools?include=base_token&duration=${duration}&page=1`);
    const k = WIN[duration];
    const toks = new Map((r.included ?? []).map((t) => [t.id, t.attributes]));
    const seen = new Set<string>();
    const out: TrendingToken[] = [];
    for (const p of r.data) {
      const t = toks.get(p.relationships.base_token.data.id);
      if (!t || QUOTES.has(t.address) || seen.has(t.address)) continue;
      seen.add(t.address);
      const a = p.attributes;
      out.push({
        pool: a.address,
        token: ref(t),
        priceUsd: num(a.base_token_price_usd),
        change24hPct: num(a.price_change_percentage.h24) === null ? null : num(a.price_change_percentage.h24)! / 100,
        volume24hUsd: num(a.volume_usd.h24),
        fdvUsd: num(a.market_cap_usd) ?? num(a.fdv_usd),
        liquidityUsd: num(a.reserve_in_usd),
        poolCreatedAt: a.pool_created_at ? Date.parse(a.pool_created_at) : null,
        capIsFdv: num(a.market_cap_usd) === null,
        change1hPct: num(a.price_change_percentage.h1) === null ? null : num(a.price_change_percentage.h1)! / 100,
        tx24: a.transactions?.h24 ?? null,
        win: { changePct: pct(a.price_change_percentage[k]), volumeUsd: num(a.volume_usd[k]), tx: a.transactions?.[k] ?? null },
      });
    }
    return out;
  });
}

export function token(address: string): Promise<MarketToken & { supply: number | null; pools: string[]; capIsFdv: boolean }> {
  return cached(`token:${address}`, 2 * 60_000, async () => {
    const r = await cg<{ data: Tok; included?: Pool[] }>(`/tokens/${address}?include=top_pools`).catch((e: Error) => {
      if (e.message.startsWith('404')) throw new HttpError(404, 'not_found', 'Token not found');
      throw e;
    });
    const pool = r.included?.[0]?.attributes;
    const a = r.data.attributes;
    const price = num(a.price_usd);
    const fdv = num(a.fdv_usd);
    return {
      pool: r.included?.[0]?.attributes.address,
      pools: (r.included ?? []).map((p) => p.attributes.address),
      supply: price && fdv ? fdv / price : null,
      token: ref(a),
      priceUsd: price,
      change24hPct: pool && num(pool.price_change_percentage.h24) !== null ? num(pool.price_change_percentage.h24)! / 100 : null,
      volume24hUsd: num(a.volume_usd?.h24),
      fdvUsd: num(a.market_cap_usd) ?? num(a.fdv_usd),
      capIsFdv: num(a.market_cap_usd) === null,
      liquidityUsd: num(a.total_reserve_in_usd),
      poolCreatedAt: pool?.pool_created_at ? Date.parse(pool.pool_created_at) : null,
    };
  });
}

type PoolRel = { data: { relationships?: { base_token?: { data?: { id?: string } }; quote_token?: { data?: { id?: string } } } } };
const notFound = (e: unknown) => (e instanceof HttpError && e.status === 404) || (e as Error).message?.startsWith('404');

// What an address is: a coin, a pool (DexScreener links carry pools) or a wallet.
export function resolve(address: string): Promise<{ kind: 'token' | 'wallet'; address: string }> {
  return cached(`resolve:${address}`, 10 * 60_000, async () => {
    const t = await token(address).catch((e) => {
      if (notFound(e)) return null;
      throw e;
    });
    if (t) return { kind: 'token' as const, address };
    const p = await cg<PoolRel>(`/pools/${address}`).catch((e) => {
      if (notFound(e)) return null;
      throw e;
    });
    const mint = (rel?: { data?: { id?: string } }) => rel?.data?.id?.replace(/^solana_/, '') ?? null;
    const base = mint(p?.data.relationships?.base_token);
    const quote = mint(p?.data.relationships?.quote_token);
    const coin = base && QUOTES.has(base) && quote && !QUOTES.has(quote) ? quote : base;
    if (coin) return { kind: 'token' as const, address: coin };
    return { kind: 'wallet' as const, address };
  });
}

export async function search(q: string): Promise<TokenRef[]> {
  const query = q.trim();
  if (!query) return [];
  return cached(`search:${query.toLowerCase()}`, 10 * 60_000, async () => {
    const r = await getJson<{ data: Pool[]; included?: Tok[] }>(`${config.cgBase}/onchain/search/pools?query=${encodeURIComponent(query)}&network=${NET}&include=base_token`, { headers });
    const toks = new Map((r.included ?? []).map((t) => [t.id, t.attributes]));
    const out = new Map<string, TokenRef>();
    for (const p of r.data) {
      const t = toks.get(p.relationships.base_token.data.id);
      if (t && !QUOTES.has(t.address) && !out.has(t.address)) out.set(t.address, ref(t));
    }
    return [...out.values()].slice(0, 10);
  });
}

export type Holder = { rank: number; address: string; label: string | null; percentage: number; valueUsd: number; realizedPnlUsd: number | null; unrealizedPnlUsd: number | null; avgBuyUsd: number | null };

export function holders(address: string): Promise<Holder[]> {
  return cached(`holders:${address}`, 10 * 60_000, async () => {
    type H = { rank: number; address: string; label: string | null; percentage: string; value: string; realized_pnl_usd: string | null; unrealized_pnl_usd: string | null; average_buy_price_usd: string | null };
    const r = await cg<{ data?: { attributes?: { holders?: H[] } } }>(`/tokens/${address}/top_holders?holders=20&include_pnl_details=true`);
    // Brand-new tokens have no holder data yet.
    return (r.data?.attributes?.holders ?? []).map((h) => ({
      rank: h.rank,
      address: h.address,
      label: label(h.address) ?? h.label,
      percentage: Number(h.percentage),
      valueUsd: Number(h.value),
      realizedPnlUsd: num(h.realized_pnl_usd),
      unrealizedPnlUsd: num(h.unrealized_pnl_usd),
      avgBuyUsd: num(h.average_buy_price_usd),
    }));
  });
}

export type Trader = { address: string; realizedUsd: number; unrealizedUsd: number | null; balance: number | null; buys: number; sells: number; boughtUsd: number; soldUsd: number };

export function topTraders(address: string): Promise<Trader[]> {
  return cached(`traders:${address}`, 10 * 60_000, async () => {
    type T = { address: string; realized_pnl_usd: string; unrealized_pnl_usd: string | null; token_balance: string | null; total_buy_count: number; total_sell_count: number; total_buy_usd: string; total_sell_usd: string };
    const r = await cg<{ data: { attributes: { traders: T[] } } }>(`/tokens/${address}/top_traders?traders=30&sort=realized_pnl_usd_desc`);
    return r.data.attributes.traders.map((t) => ({
      address: t.address,
      realizedUsd: Number(t.realized_pnl_usd),
      unrealizedUsd: num(t.unrealized_pnl_usd),
      balance: num(t.token_balance),
      buys: t.total_buy_count,
      sells: t.total_sell_count,
      boughtUsd: Number(t.total_buy_usd),
      soldUsd: Number(t.total_sell_usd),
    }));
  });
}

// Wallets trading right now: recent buys/sells over a size floor on today's trending pools.
export const ACTIVE = { pools: 6, minUsd: 500, wallets: 15 };

export function activeTraders(): Promise<string[]> {
  return cached('active', 3 * 60_000, async () => {
    type Tr = { attributes: { tx_from_address: string; volume_in_usd: string; block_timestamp: string } };
    const pools = (await trending()).filter((m) => m.pool).slice(0, ACTIVE.pools);
    const lists = await Promise.all(pools.map((m) => cg<{ data: Tr[] }>(`/pools/${m.pool}/trades?trade_volume_in_usd_greater_than=${ACTIVE.minUsd}`).then((r) => r.data).catch(() => [] as Tr[])));
    // Rank by how much each wallet moved; wallets that show up in many trades a minute are bots and get dropped.
    const by = new Map<string, { usd: number; n: number }>();
    for (const t of lists.flat()) {
      const a = t.attributes.tx_from_address;
      const e = by.get(a) ?? { usd: 0, n: 0 };
      e.usd += Number(t.attributes.volume_in_usd);
      e.n += 1;
      by.set(a, e);
    }
    return [...by]
      .filter(([, e]) => e.n <= 6)
      .sort((a, b) => b[1].usd - a[1].usd)
      .slice(0, ACTIVE.wallets)
      .map(([a]) => a);
  });
}

function parsePools(r: { data: Pool[]; included?: Tok[] }): MarketToken[] {
  const toks = new Map((r.included ?? []).map((t) => [t.id, t.attributes]));
  const seen = new Set<string>();
  const out: MarketToken[] = [];
  for (const p of r.data) {
    const t = toks.get(p.relationships.base_token.data.id);
    if (!t || QUOTES.has(t.address) || seen.has(t.address)) continue;
    seen.add(t.address);
    const a = p.attributes;
    out.push({
      pool: a.address,
      token: ref(t),
      priceUsd: num(a.base_token_price_usd),
      change24hPct: num(a.price_change_percentage.h24) === null ? null : num(a.price_change_percentage.h24)! / 100,
      volume24hUsd: num(a.volume_usd.h24),
      fdvUsd: num(a.market_cap_usd) ?? num(a.fdv_usd),
      liquidityUsd: num(a.reserve_in_usd),
      poolCreatedAt: a.pool_created_at ? Date.parse(a.pool_created_at) : null,
    });
  }
  return out;
}

// Freshly created Solana pools from CoinGecko on-chain data.
export function newPools(): Promise<MarketToken[]> {
  return cached('new_pools', 60_000, async () => {
    const r = await cg<{ data: Pool[]; included?: Tok[] }>('/new_pools?include=base_token&page=1');
    return parsePools(r);
  });
}

// Pro-tier Megafilter: screen Solana pools directly against the user's liquidity & pool-age rules.
export function screenPools(opts: { minLiqUsd?: number | null; minAgeHours?: number | null }): Promise<MarketToken[]> {
  const minLiq = opts.minLiqUsd && opts.minLiqUsd > 0 ? Math.round(opts.minLiqUsd) : null;
  const minAge = opts.minAgeHours && opts.minAgeHours > 0 ? Math.round(opts.minAgeHours) : null;
  const key = `screen:${minLiq ?? 0}:${minAge ?? 0}`;
  return cached(key, 90_000, async () => {
    const q = new URLSearchParams({
      networks: NET,
      include: 'base_token',
      sort: 'h24_volume_usd_desc',
      checks: 'no_honeypot',
      page: '1',
    });
    if (minLiq) q.set('reserve_in_usd_min', String(minLiq));
    if (minAge) q.set('pool_created_hour_min', String(minAge));
    const r = await getJson<{ data: Pool[]; included?: Tok[] }>(`${config.cgBase}/onchain/pools/megafilter?${q}`, { headers });
    return parsePools(r);
  });
}

export type TokenSocials = { website: string | null; twitter: string | null; telegram: string | null };

// Token metadata & social links from CoinGecko on-chain /tokens/{address}/info.
export function tokenSocials(mint: string): Promise<TokenSocials> {
  return cached(`socials:${mint}`, 15 * 60_000, async () => {
    type InfoRes = {
      data?: {
        attributes?: {
          websites?: string[];
          twitter_handle?: string | null;
          telegram_handle?: string | null;
        };
      };
    };
    const r = await cg<InfoRes>(`/tokens/${mint}/info`).catch(() => ({ data: undefined }));
    const a = r.data?.attributes;
    const website = a?.websites?.find((u) => /^https?:\/\//.test(u)) ?? null;
    const tw = a?.twitter_handle?.trim().replace(/^@/, '') || null;
    const tg = a?.telegram_handle?.trim().replace(/^@/, '') || null;
    return {
      website,
      twitter: tw ? (tw.startsWith('http') ? tw : `https://x.com/${tw}`) : null,
      telegram: tg ? (tg.startsWith('http') ? tg : `https://t.me/${tg}`) : null,
    };
  });
}

export type DumpEvent = {
  txHash: string;
  at: number;
  wallet: string;
  role: 'dev' | 'whale';
  usd: number;
  pctSupply: number | null;
};

// Detects recent large sells ($2K+) by the token's developer or a Top-10 whale holder, across all of the token's pools.
export function tokenDumps(mint: string): Promise<{ token: TokenRef; dumps: DumpEvent[] }> {
  return cached(`dumps:${mint}`, 60_000, async () => {
    const [t, hs, info] = await Promise.all([
      token(mint),
      holders(mint).catch(() => [] as Holder[]),
      cg<{ data?: { attributes?: { developer_address?: string | null } } }>(`/tokens/${mint}/info`).catch(() => ({ data: undefined })),
    ]);
    if (!t.pool) return { token: t.token, dumps: [] };

    const dev = info.data?.attributes?.developer_address ?? null;
    const poolSet = new Set(t.pools ?? [t.pool]);
    const topWhales = new Map<string, number>();
    // The ten biggest holders that are not pools or exchanges.
    for (const h of hs) {
      if (topWhales.size >= 10) break;
      if (poolSet.has(h.address) || (h.label && /pool|raydium|orca|meteora|exchange|binance|okx|bybit|coinbase/i.test(h.label))) continue;
      topWhales.set(h.address, h.percentage);
    }

    type PoolTrade = {
      attributes: {
        tx_hash: string;
        block_timestamp: string;
        kind: 'buy' | 'sell';
        tx_from_address: string;
        volume_in_usd: string;
      };
    };
    const r = await cg<{ data: PoolTrade[] }>(`/tokens/${mint}/trades?trade_volume_in_usd_greater_than=2000`).catch(() => ({ data: [] as PoolTrade[] }));
    const cutoff = Date.now() - 2 * 3_600_000;
    const seen = new Set<string>();
    const dumps: DumpEvent[] = [];

    for (const tr of r.data) {
      const a = tr.attributes;
      if (a.kind !== 'sell') continue;
      const at = Date.parse(a.block_timestamp);
      if (!Number.isFinite(at) || at < cutoff) continue;
      const wallet = a.tx_from_address;
      const isDev = dev !== null && wallet === dev;
      const whalePct = topWhales.get(wallet);
      if (!isDev && whalePct === undefined) continue;
      if (seen.has(a.tx_hash)) continue;
      seen.add(a.tx_hash);
      dumps.push({
        txHash: a.tx_hash,
        at,
        wallet,
        role: isDev ? 'dev' : 'whale',
        usd: Number(a.volume_in_usd) || 0,
        pctSupply: whalePct ?? null,
      });
    }

    dumps.sort((a, b) => b.at - a.at);
    return { token: t.token, dumps: dumps.slice(0, 5) };
  });
}
