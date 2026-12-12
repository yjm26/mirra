import { config } from '../config.ts';
import { getJson } from '../sources/fetch.ts';
import { cached } from './market.ts';

// Tokenized stocks (xStocks) from CoinGecko, each with its Solana mint.
const headers = { 'x-cg-pro-api-key': config.cgKey, accept: 'application/json' };
const cg = <T>(path: string) => getJson<T>(`${config.cgBase}${path}`, { headers });

export const MARKETS = {
  stocksCategory: 'xstocks-ecosystem',
  stocks: 40,
};

type Coin = { id: string; symbol: string; name: string; image: string | null; current_price: number | null; market_cap: number | null; price_change_percentage_24h: number | null; sparkline_in_7d?: { price: number[] } };
export type MarketRow = { id: string; symbol: string; name: string; imageUrl: string | null; priceUsd: number | null; marketCapUsd: number | null; change24hPct: number | null; spark: number[]; mint: string | null };

// Coin id → Solana mint, from the full coin list (one call a day).
const solanaMints = () =>
  cached('solmints', 24 * 3_600_000, async () => {
    const list = await cg<{ id: string; platforms: Record<string, string | null> }[]>('/coins/list?include_platform=true');
    return new Map(list.flatMap((c) => (c.platforms.solana ? [[c.id, c.platforms.solana] as const] : [])));
  });

// Every 4th point of the 7-day sparkline is plenty for a row chart.
const thin = (p: number[] | undefined) => (p ?? []).filter((_, i, a) => i % 4 === 0 || i === a.length - 1);

function row(c: Coin, mints: Map<string, string>): MarketRow {
  return {
    id: c.id,
    symbol: c.symbol.toUpperCase(),
    name: c.name,
    imageUrl: c.image,
    priceUsd: c.current_price,
    marketCapUsd: c.market_cap,
    change24hPct: c.price_change_percentage_24h === null ? null : c.price_change_percentage_24h / 100,
    spark: thin(c.sparkline_in_7d?.price),
    mint: mints.get(c.id) ?? null,
  };
}

export function stocks(): Promise<MarketRow[]> {
  return cached('mk:stocks', 3 * 60_000, async () => {
    const [coins, mints] = await Promise.all([cg<Coin[]>(`/coins/markets?vs_currency=usd&category=${MARKETS.stocksCategory}&order=market_cap_desc&per_page=${MARKETS.stocks}&sparkline=true`), solanaMints()]);
    return coins.map((c) => row(c, mints)).filter((r) => r.mint);
  });
}
