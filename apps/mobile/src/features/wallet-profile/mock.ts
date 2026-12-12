import type { TokenRef } from '@mirra/core';
import { mockTopTraders, mockWallets, mockTokens } from '@/shared/lib/mock';
import type { RelatedWallets, WalletProfile, WalletTrade } from './schema';

// Sample wallets in the server's shapes, seeded by address, for running without the server.
const SOL_USD = 58;
const MEMES = ['MOODENG', 'GOAT', 'PNUT', 'FWOG', 'MEW', 'MICHI', 'GIGA', 'SPX', 'ZEREBRO', 'CHILLGUY', 'RETAIL', 'BLOX'];
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const fakeAddr = (s: string) => Array.from({ length: 44 }, (_, i) => B58[(s.charCodeAt(i % s.length) * (i + 7) + i) % 58]).join('');
const MEME_TOKENS: TokenRef[] = MEMES.map((symbol) => ({ address: fakeAddr(symbol), symbol, name: symbol, imageUrl: null }));
const ALL_TOKENS = [...Object.values(mockTokens), ...MEME_TOKENS];
const TAGS = [
  { id: 'sniper', label: 'Sniper', reason: '41% of buys within 2 min of launch' },
  { id: 'early', label: 'Early buyer', reason: 'Median entry at $38K market cap' },
  { id: 'daytrader', label: 'Day trader', reason: 'Median hold 4h' },
  { id: 'smart', label: 'Smart money', reason: '68% win rate, $412K realized' },
  { id: 'whale', label: 'Whale', reason: 'Median buy $8K' },
  { id: 'volume', label: 'High volume', reason: '412 swaps in 30 days' },
];

// Display names we know (leaderboard, followed wallets). Real server labels come later.
export function knownName(address: string) {
  return mockTopTraders.find((t) => t.address === address)?.name ?? mockWallets.find((w) => w.address === address)?.label ?? null;
}

function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function series(n: number, end: number, days: number, r: () => number, now: number) {
  const steps = Array.from({ length: n }, () => (r() - 0.32) * (Math.abs(end) / n) * 2.4);
  const raw: number[] = [];
  steps.reduce((acc, s) => (raw.push(acc + s), acc + s), 0);
  const k = end / (raw.at(-1) || 1);
  const t0 = now - days * 86_400_000;
  return [{ ts: t0, usd: 0 }, ...raw.map((v, i) => ({ ts: t0 + ((i + 1) / n) * days * 86_400_000, usd: v * k }))];
}

export function mockProfile(address: string, now = Date.now()): WalletProfile {
  const r = rng(address);
  const top = mockTopTraders.find((t) => t.address === address);
  const w = mockWallets.find((x) => x.address === address);
  const pnl30 = top?.pnlUsd ?? w?.pnl30dUsd ?? Math.round((r() - 0.35) * 40_000);
  const winRate = top?.winRate ?? w?.winRate ?? 0.3 + r() * 0.4;
  const trades30 = top?.trades ?? w?.trades30d ?? Math.round(20 + r() * 300);

  const range = (mult: number, days: number) => {
    const realizedUsd = Math.round(pnl30 * mult);
    const tokens = Math.max(8, Math.round(trades30 * mult * 0.4));
    const wins = Math.round(tokens * winRate);
    const big = Math.round(wins * (0.08 + r() * 0.1));
    const mid = Math.round(wins * (0.2 + r() * 0.15));
    const losses = tokens - wins;
    const hard = Math.round(losses * (0.2 + r() * 0.3));
    return {
      realizedUsd,
      roi: realizedUsd / (Math.abs(realizedUsd) * (2 + r() * 3) || 1),
      winRate,
      unrealizedUsd: Math.round((r() - 0.55) * Math.abs(pnl30) * 0.04),
      medianRoi: (r() - 0.2) * 0.3,
      avgEntryMcUsd: Math.round(4_000 + r() * 400_000),
      trades: Math.round(trades30 * mult),
      volumeUsd: Math.abs(realizedUsd) * 4,
      tokens,
      series: series(60, realizedUsd, days, r, now),
      dist: [big, mid, wins - big - mid, losses - hard, hard] as [number, number, number, number, number],
    };
  };

  const topTokens = [...ALL_TOKENS]
    .sort(() => r() - 0.5)
    .slice(0, 8)
    .map((token, i) => {
      const pnlUsd = Math.round(Math.abs(pnl30) * (0.22 / (i + 1.4)) * (i === 7 && pnl30 > 0 ? -0.3 : 1) * (pnl30 < 0 && i > 3 ? -1 : 1));
      const open = r() > 0.7;
      return { token, pnlUsd, roi: pnlUsd > 0 ? 0.6 + r() * 11 : -(0.1 + r() * 0.8), unrealizedUsd: open ? Math.round((r() - 0.5) * 2_000) : 0, open };
    });

  const sol = Math.round((80 + r() * 2_400) * 10) / 10;
  const holdings = [...MEME_TOKENS]
    .sort(() => r() - 0.5)
    .slice(0, 6)
    .map((token) => ({ token, amount: Math.round(2e6 + r() * 4e7), valueUsd: Math.round(300 + r() * 9_000), supplyPct: 0.002 + r() * 0.05 }))
    .sort((a, b) => b.valueUsd - a.valueUsd);

  return {
    address,
    firstSeen: now - Math.round(90 + r() * 900) * 86_400_000,
    coverage: { from: now - 30 * 86_400_000, complete: true, transactions: trades30 * 3, syncedAt: now },
    sol,
    solUsd: sol * SOL_USD,
    portfolioUsd: Math.round(sol * SOL_USD + holdings.reduce((a, h) => a + h.valueUsd, 0)),
    tags: [...TAGS].sort(() => r() - 0.5).slice(0, 2 + Math.floor(r() * 2)),
    copyScore: Math.round(10 + r() * 85),
    avgHoldMins: Math.round(4 + r() * 600),
    stats: { '24h': range(0.04, 1), '7d': range(0.24, 7), '30d': range(1, 30), all: range(2, 90) },
    topTokens,
    holdings,
  };
}

export function mockFeed(address: string, now = Date.now()): WalletTrade[] {
  const r = rng(address + 'feed');
  let t = now - 6_000;
  return Array.from({ length: 14 }, (_, i) => {
    t -= Math.round(r() * 9 * 60_000);
    const side = r() > 0.38 ? 'buy' : 'sell';
    const sol = Math.round((0.2 + r() * 12) * 100) / 100;
    return {
      id: `${address.slice(0, 6)}-${i}`,
      signature: `${address.slice(0, 6)}${i}`,
      side,
      token: MEME_TOKENS[Math.floor(r() * MEME_TOKENS.length)]!,
      amount: Math.round(1e5 + r() * 3e7),
      quote: 'SOL',
      quoteAmount: sol,
      totalUsd: sol * SOL_USD,
      mcUsd: Math.round(3_500 + r() * 900_000),
      holdPct: side === 'sell' && r() > 0.4 ? null : 0.005 + r() * 0.04,
      venue: r() > 0.5 ? 'Pump.fun' : 'Jupiter',
      at: t,
    };
  });
}

export function mockRelated(address: string, now = Date.now()): RelatedWallets {
  const r = rng(address + 'rel');
  const a = (i: number) => fakeAddr(address + i);
  return {
    funder: r() > 0.4 ? { address: '5tzFkiKscXHK5ZXCGbXZxdw7gTjjD1mBwuoFbhUvuAi9', label: 'Binance', sol: 12.4, firstSeen: now - 400 * 86_400_000 } : { address: a(9), label: null, sol: 3.2, firstSeen: now - 120 * 86_400_000 },
    sameFunder: [1, 2].map((i) => ({ address: a(i + 20), sol: Math.round(r() * 20 * 10) / 10, at: now - i * 86_400_000 })),
    counterparties: [0, 1, 2, 3].map((i) => ({
      address: a(i),
      label: null,
      relation: (['both', 'sends_to', 'receives_from', 'sends_to'] as const)[i]!,
      solIn: i === 1 || i === 3 ? 0 : Math.round(r() * 80 * 10) / 10,
      solOut: i === 2 ? 0 : Math.round(r() * 80 * 10) / 10,
      transfers: 2 + Math.floor(r() * 20),
      lastAt: now - Math.round(r() * 20) * 86_400_000,
    })),
  };
}
