import { label } from '../wallets/labels.ts';
import { tokensMulti } from '../sources/coingecko.ts';
import { topTraders, trending, type TokenRef, type Trader } from './market.ts';
import { periodBoard } from './periodPnl.ts';

// Leaderboard: the best traders across today's trending Solana tokens, from CoinGecko top traders.
export const BOARD = {
  tokens: 10, // trending tokens to scan
  maxTrades: 3000, // more swaps than this on one token reads as a market-making bot
  minBoughtUsd: 200, // dust traders and airdrop sellers are skipped
};

export type BoardRow = { address: string; label: string | null; realizedUsd: number; unrealizedUsd: number; tokens: number; winRate: number; trades: number; best: { token: TokenRef; realizedUsd: number } };
export type TopTrade = { id: string; trader: string; traderAddress: string; token: TokenRef; open: boolean; pnlUsd: number };

const isBot = (t: Trader) => t.buys + t.sells > BOARD.maxTrades;
const counts = (t: Trader) => t.boughtUsd >= BOARD.minBoughtUsd && !isBot(t);

async function scan() {
  const toks = (await trending()).slice(0, BOARD.tokens);
  const lists = await Promise.all(toks.map((m) => topTraders(m.token.address).then((t) => ({ token: m.token, traders: t.filter(counts) })).catch(() => ({ token: m.token, traders: [] as Trader[] }))));
  return lists;
}

export async function leaderboard(): Promise<BoardRow[]> {
  const by = new Map<string, BoardRow>();
  for (const { token, traders } of await scan()) {
    for (const t of traders) {
      const r = by.get(t.address) ?? { address: t.address, label: label(t.address), realizedUsd: 0, unrealizedUsd: 0, tokens: 0, winRate: 0, trades: 0, best: { token, realizedUsd: -Infinity } };
      r.realizedUsd += t.realizedUsd;
      r.unrealizedUsd += t.unrealizedUsd ?? 0;
      r.tokens += 1;
      r.winRate += t.realizedUsd > 0 ? 1 : 0; // wins for now, turned into a rate below
      r.trades += t.buys + t.sells;
      if (t.realizedUsd > r.best.realizedUsd) r.best = { token, realizedUsd: t.realizedUsd };
      by.set(t.address, r);
    }
  }
  return [...by.values()]
    .map((r) => ({ ...r, winRate: r.winRate / r.tokens }))
    .sort((a, b) => b.realizedUsd - a.realizedUsd)
    .slice(0, 50);
}

// Each active wallet's best closed trade in the last 24h, biggest first (with real token logos).
export async function topTrades(): Promise<TopTrade[]> {
  const [board, trend] = await Promise.all([periodBoard('24h'), trending().catch(() => [])]);
  const imgs = new Map<string, string>();
  for (const m of trend) if (m.token.imageUrl) imgs.set(m.token.address, m.token.imageUrl);

  const rows: TopTrade[] = [];
  for (const r of board) {
    const b = r.best;
    if (!b || b.pnlUsd < 1) continue;
    const name = r.label ?? `${r.address.slice(0, 4)}…${r.address.slice(-4)}`;
    rows.push({
      id: `${b.mint}:${r.address}`,
      trader: name,
      traderAddress: r.address,
      token: { address: b.mint, symbol: b.symbol, name: b.name, imageUrl: imgs.get(b.mint) ?? null },
      open: false,
      pnlUsd: b.pnlUsd,
    });
  }
  const top = rows.sort((a, b) => b.pnlUsd - a.pnlUsd).slice(0, 8);
  const missing = [...new Set(top.filter((t) => !t.token.imageUrl).map((t) => t.token.address))];
  if (missing.length) {
    const meta = await tokensMulti(missing).catch(() => []);
    for (const m of meta) if (m.image) imgs.set(m.mint, m.image);
    for (const t of top) if (!t.token.imageUrl) t.token.imageUrl = imgs.get(t.token.address) ?? null;
  }
  return top;
}
