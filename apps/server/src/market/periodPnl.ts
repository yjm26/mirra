import { config } from '../config.ts';
import { countCall } from '../sources/fetch.ts';
import { leaderboard, type BoardRow } from './leaderboard.ts';
import { activeTraders, cached } from './market.ts';
import { scoreWallet, type PeriodRow, type Stat, type Trade } from './periodScore.ts';

// PnL over 24h / 7d / 30d from CoinGecko wallet data: every sell in the window is valued
// against the wallet's average buy price for that coin (wallet PnL endpoint).
export type Period = '24h' | '7d' | '30d';
export const PERIOD = {
  ms: { '24h': 86_400_000, '7d': 7 * 86_400_000, '30d': 30 * 86_400_000 } as Record<Period, number>,
  pages: { '24h': 2, '7d': 3, '30d': 4 } as Record<Period, number>, // 300 trades a page
  wallets: 40, // board wallets rescored per period
  active: 30, // plus wallets trading trending coins right now
  parallel: 4,
};

const headers = { 'x-cg-pro-api-key': config.cgKey, accept: 'application/json' };
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 16);

async function cg<T>(path: string): Promise<T> {
  countCall(`${config.cgBase}${path}`);
  const res = await fetch(`${config.cgBase}${path}`, { headers });
  if (!res.ok) throw new Error(`coingecko ${res.status} ${path.split('?')[0]}`);
  return (await res.json()) as T;
}

const costBasis = (wallet: string) =>
  cached(`cost:${wallet}`, 10 * 60_000, async () => {
    const r = await cg<{ data: { attributes: { token_stats: Stat[] } } }>(`/onchain/wallets/${wallet}/pnl?networks=solana&per_page=300`);
    return new Map(r.data.attributes.token_stats.map((s) => [s.address, s]));
  });

const trades = (wallet: string, period: Period) => cached(`wtrades:${wallet}:${period}`, 10 * 60_000, () => fetchTrades(wallet, period));

async function fetchTrades(wallet: string, period: Period) {
  const to = Date.now();
  const out: Trade[] = [];
  let cursor: string | null = null;
  for (let i = 0; i < PERIOD.pages[period]; i++) {
    const q = `from=${iso(to - PERIOD.ms[period])}&to=${iso(to)}&per_page=300${cursor ? `&cursor=${cursor}` : ''}`;
    const r: { data: Trade[]; meta: { next_cursor: string | null } } = await cg(`/onchain/networks/solana/wallets/${wallet}/trades?${q}`);
    out.push(...r.data);
    cursor = r.meta.next_cursor;
    if (!cursor) return { list: out, partial: false };
  }
  return { list: out, partial: true };
}

async function pool<T, R>(items: T[], n: number, fn: (t: T) => Promise<R>) {
  const out: R[] = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const item = items[i++]!;
        out.push(await fn(item));
      }
    }),
  );
  return out;
}

// Wallets scored on the board: top traders on trending tokens plus wallets trading them now.
async function candidates() {
  const [board, active] = await Promise.all([leaderboard(), activeTraders().catch(() => [] as string[])]);
  return [...new Set([...board.slice(0, PERIOD.wallets).map((b: BoardRow) => b.address), ...active.slice(0, PERIOD.active)])];
}

// Coin → how many board wallets bought it in the last 24h.
export function smartBuys(): Promise<Map<string, number>> {
  return cached('smartbuys', 10 * 60_000, async () => {
    const lists = await pool(await candidates(), PERIOD.parallel, (a) => trades(a, '24h').catch(() => ({ list: [] as Trade[], partial: false })));
    const count = new Map<string, number>();
    for (const { list } of lists) {
      const bought = new Set(list.filter((t) => t.attributes.kind === 'buy' && !t.attributes.is_anomalous).map((t) => t.attributes.to_token_address));
      for (const m of bought) count.set(m, (count.get(m) ?? 0) + 1);
    }
    return count;
  });
}

export function periodBoard(period: Period): Promise<PeriodRow[]> {
  return cached(`board:${period}`, 10 * 60_000, async () => {
    const base = await candidates();
    const rows = await pool(base, PERIOD.parallel, async (address) => {
      try {
        const [t, basis] = await Promise.all([trades(address, period), costBasis(address)]);
        return scoreWallet(address, t.list, basis, t.partial);
      } catch (e) {
        console.warn('period pnl', address.slice(0, 6), (e as Error).message);
        return null;
      }
    });
    return rows
      .filter((r): r is PeriodRow => !!r && Math.abs(r.pnlUsd) >= 1)
      .sort((a, b) => b.pnlUsd - a.pnlUsd);
  });
}
