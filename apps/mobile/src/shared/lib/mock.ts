import { evaluateSafety, type Alert, type Holder, type PnlRow, type TokenRef, type WalletSummary } from '@mirra/core';
import { ApiError } from './errors';
import { useDevState } from './devState';

// Sample data until the server is wired. Dev builds can force each UI state.
const T = {
  BONK: { address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK', name: 'Bonk', imageUrl: 'https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg' },
  WIF: { address: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', symbol: 'WIF', name: 'dogwifhat', imageUrl: 'https://coin-images.coingecko.com/coins/images/33566/large/dogwifhat.jpg' },
  JUP: { address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', symbol: 'JUP', name: 'Jupiter', imageUrl: 'https://coin-images.coingecko.com/coins/images/34188/large/jup.png' },
  POPCAT: { address: '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr', symbol: 'POPCAT', name: 'Popcat', imageUrl: 'https://coin-images.coingecko.com/coins/images/33760/large/image.jpg' },
  NEWT: { address: '8HGyAAB1yoM1ttS7pXjHMa3dukTFGQggnFFH3hJZgzQh', symbol: 'COPE', name: 'Cope', imageUrl: 'https://coin-images.coingecko.com/coins/images/14567/large/COPE.png' },
} satisfies Record<string, TokenRef>;

export const W = {
  whale: '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1',
  ansem: 'AVAZvHLR2PcWpDf8BXY4rVxNHYRBytycHkcB5z5QNXYm',
  degen: 'GThUX1Atko4tqhN2NaiTazWSeFWMuiUvfFnyJyUghFMJ',
  quiet: '3vHmNmz1R3JdXcy7zPSo3GTWd6v7JhbZ8wUQ7x7XqJxw',
} as const;

const now = Date.now();
const min = 60_000;

const safe = evaluateSafety({ mintAuthority: false, freezeAuthority: false, top10HolderPct: 22, liquidityUsd: 4_800_000, poolAgeHours: 9000, gtScore: 82 });
const caution = evaluateSafety({ mintAuthority: false, freezeAuthority: false, top10HolderPct: 41, liquidityUsd: 86_000, poolAgeHours: 30, gtScore: 55 });
const danger = evaluateSafety({ mintAuthority: true, freezeAuthority: false, top10HolderPct: 72, liquidityUsd: 9_400, poolAgeHours: 2, gtScore: 18 });

const trade = (wallet: string, side: 'buy' | 'sell', token: TokenRef, valueUsd: number, priceUsd: number, ago: number) => ({
  signature: `${wallet.slice(0, 6)}${ago}${side}`,
  wallet,
  side,
  token,
  amount: valueUsd / priceUsd,
  priceUsd,
  valueUsd,
  timestamp: now - ago * min,
});

export const mockAlerts: Alert[] = [
  { id: 'a1', trade: trade(W.whale, 'buy', T.WIF, 48_200, 2.41, 1), walletLabel: 'whale.sol', walletPnl30dUsd: 412_880, safety: safe, isExit: false },
  { id: 'a2', trade: trade(W.ansem, 'sell', T.POPCAT, 12_900, 0.86, 7), walletLabel: 'ansem', walletPnl30dUsd: 96_420, safety: caution, isExit: true },
  { id: 'a3', trade: trade(W.degen, 'buy', T.NEWT, 2_150, 0.00042, 18), walletLabel: null, walletPnl30dUsd: -3_210, safety: danger, isExit: false },
  { id: 'a4', trade: trade(W.whale, 'buy', T.JUP, 22_500, 0.94, 52), walletLabel: 'whale.sol', walletPnl30dUsd: 412_880, safety: safe, isExit: false },
  { id: 'a5', trade: trade(W.quiet, 'buy', T.BONK, 6_300, 0.0000189, 140), walletLabel: 'quietmoney', walletPnl30dUsd: 41_220, safety: safe, isExit: false },
];

export const mockWallets: WalletSummary[] = [
  { address: W.whale, label: 'whale.sol', pnl30dUsd: 412_880, winRate: 0.68, trades30d: 54, muted: false },
  { address: W.ansem, label: 'ansem', pnl30dUsd: 96_420, winRate: 0.57, trades30d: 121, muted: false },
  { address: W.quiet, label: 'quietmoney', pnl30dUsd: 41_220, winRate: 0.72, trades30d: 18, muted: false },
  { address: W.degen, label: null, pnl30dUsd: -3_210, winRate: 0.31, trades30d: 260, muted: true },
];

export const mockHolders: Holder[] = [
  { rank: 1, address: W.whale, label: 'whale.sol', percentage: 3.82, valueUsd: 9_420_000, realizedPnlUsd: 1_240_000, unrealizedPnlUsd: 3_880_000 },
  { rank: 2, address: W.quiet, label: 'quietmoney', percentage: 2.11, valueUsd: 5_200_000, realizedPnlUsd: 312_000, unrealizedPnlUsd: 1_020_000 },
  { rank: 3, address: W.ansem, label: 'ansem', percentage: 1.48, valueUsd: 3_650_000, realizedPnlUsd: -84_000, unrealizedPnlUsd: 640_000 },
  { rank: 4, address: W.degen, label: null, percentage: 0.92, valueUsd: 2_270_000, realizedPnlUsd: null, unrealizedPnlUsd: null },
];

export const mockPnl: PnlRow[] = [
  { token: T.WIF, boughtUsd: 1_200, soldUsd: 1_940, realizedUsd: 740, unrealizedUsd: 112, trades: 4 },
  { token: T.JUP, boughtUsd: 800, soldUsd: 610, realizedUsd: -190, unrealizedUsd: 0, trades: 2 },
  { token: T.BONK, boughtUsd: 300, soldUsd: 0, realizedUsd: 0, unrealizedUsd: -42, trades: 1 },
  { token: T.POPCAT, boughtUsd: 450, soldUsd: 612, realizedUsd: 162, unrealizedUsd: 0, trades: 3 },
];

export type TopTrader = { address: string; name: string; pnlUsd: number; winRate: number; trades: number; best: string | null };

// Leaders by realized PnL. The server builds this from CoinGecko top traders.
export const mockTopTraders: TopTrader[] = [
  { address: W.whale, name: 'whale.sol', pnlUsd: 2_612_400, winRate: 0.68, trades: 54, best: null },
  { address: 'Hx7Qd2LmVvB9kP3uN8sYw4rT6cJ1fE5aZ0gXoM2pK9qR', name: 'cupsey', pnlUsd: 1_104_900, winRate: 0.61, trades: 412, best: null },
  { address: 'Fq9Rt3WnKe2Lb8Vx5Mz1Pc7Hy4Sd6Ga0Ju2No8Ik3Lm5', name: 'basketbasket', pnlUsd: 604_800, winRate: 0.72, trades: 38, best: null },
  { address: W.ansem, name: 'ansem', pnlUsd: 521_700, winRate: 0.57, trades: 121, best: null },
  { address: 'Bn4Kx8Pq2Lw6Ry0Tz3Vc9Hm5Sd1Gf7Ja2No6Ik8Lu4Me0', name: 'pumponomics', pnlUsd: 502_600, winRate: 0.49, trades: 690, best: null },
  { address: 'Cr2Mv6Ty9Lq3Nw7Bx1Kz5Pd8Hf4Sg0Ja6Je2No9Iu3Lk7', name: 'frankdegods', pnlUsd: 388_150, winRate: 0.55, trades: 96, best: null },
  { address: W.quiet, name: 'quietmoney', pnlUsd: 241_220, winRate: 0.81, trades: 18, best: null },
  { address: 'Dk5Nr1Wy8Lp4Mx2Bv7Kq3Tz9Hg6Sf0Ja1Je5No2Iu8Lm4', name: 'orangie', pnlUsd: 199_730, winRate: 0.53, trades: 233, best: null },
  { address: 'Ep8Ls3Vz6Kn1Mw9By4Qx2Tc7Hd5Sg0Ja3Je8No1Iu6Lk2', name: 'jijo', pnlUsd: 152_870, winRate: 0.6, trades: 75, best: null },
  { address: 'Gt1Mz7Wq4Lr9Nx3Bk6Vy2Tp8Hc5Sd0Ja4Je1No7Iu2Lm9', name: 'gake', pnlUsd: 118_400, winRate: 0.64, trades: 44, best: null },
];

export type Range = '24h' | '7d' | '30d' | 'all';
export type Holding = { token: TokenRef; amount: number; valueUsd: number; change24hPct: number };
export type Portfolio = { valueUsd: number; series: Record<Range, number[]>; holdings: Holding[] };
export type TopTrade = { id: string; trader: string; traderAddress: string; token: TokenRef; open: boolean; pnlUsd: number };

// Seeded, smoothed walk that ends at `end` and rises by `gain` over the range.
function walk(n: number, end: number, gain: number, vol: number, seed: number) {
  let x = seed;
  const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
  const noise: number[] = [];
  let v = 0;
  for (let i = 0; i < n; i++) noise.push((v = v * 0.92 + (rnd() - 0.5) * vol));
  const start = end / (1 + gain);
  return noise.map((e, i) => {
    const t = i / (n - 1);
    const base = start + (end - start) * t;
    return i === n - 1 ? end : base * (1 + e * Math.sin(Math.PI * t) * 2);
  });
}

const VALUE = 12_847.52;
export const mockPortfolio: Portfolio = {
  valueUsd: VALUE,
  series: { '24h': walk(60, VALUE, 0.034, 0.008, 7), '7d': walk(84, VALUE, 0.081, 0.012, 11), '30d': walk(90, VALUE, -0.046, 0.016, 3), all: walk(120, VALUE, 0.62, 0.02, 5) },
  holdings: [
    { token: T.WIF, amount: 2_140, valueUsd: 5_157.4, change24hPct: 0.062 },
    { token: T.JUP, amount: 3_900, valueUsd: 3_666.0, change24hPct: -0.018 },
    { token: T.BONK, amount: 98_000_000, valueUsd: 1_852.2, change24hPct: 0.114 },
    { token: T.POPCAT, amount: 1_980, valueUsd: 1_702.8, change24hPct: -0.041 },
    { token: T.NEWT, amount: 1_118_000, valueUsd: 469.12, change24hPct: 0.38 },
  ],
};

export const mockTopTrades: TopTrade[] = [
  { id: 't1', trader: 'whale.sol', traderAddress: W.whale, token: T.WIF, open: false, pnlUsd: 540_681.24 },
  { id: 't2', trader: 'cupsey', traderAddress: 'Hx7Qd2LmVvB9kP3uN8sYw4rT6cJ1fE5aZ0gXoM2pK9qR', token: T.POPCAT, open: true, pnlUsd: 335_031.69 },
  { id: 't3', trader: 'basketbasket', traderAddress: 'Fq9Rt3WnKe2Lb8Vx5Mz1Pc7Hy4Sd6Ga0Ju2No8Ik3Lm5', token: T.BONK, open: false, pnlUsd: 212_400.1 },
  { id: 't4', trader: 'ansem', traderAddress: W.ansem, token: T.JUP, open: true, pnlUsd: 98_420.55 },
];

export const mockTokens = T;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function mockFetch<T>(data: T, opts: { emptyValue?: T; latency?: number } = {}): Promise<T> {
  const state = useDevState.getState().state;
  if (state === 'loading') return new Promise(() => {});
  await sleep(opts.latency ?? 450);
  if (state === 'error') throw new ApiError('server');
  if (state === 'offline') throw new ApiError('offline');
  if (state === 'rate_limited') throw new ApiError('rate_limited', undefined, 30);
  if (state === 'empty' && opts.emptyValue !== undefined) return opts.emptyValue;
  return data;
}
