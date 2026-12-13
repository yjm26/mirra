import { create } from 'zustand';
import type { TokenRef } from '@mirra/core';
import { prefetchToken } from './prefetch';

// Which token the buy/sell sheet is open for.
// `quick` is a dollar amount: the sheet opens on the review step with it filled in.
// `entry` is the market cap a followed wallet bought at, to show how late a copy is.
// `copyOf` marks a copy trade, so it counts toward that wallet's daily limit.
// `share` (sell only) fills that share of your balance, for mirroring a tracked wallet's sell.
export type CopyEntry = { who: string; mcUsd: number; maxLate?: number | null; copyOf?: string };
export const useTradeSheet = create<{ token: TokenRef | null; side: 'buy' | 'sell'; priceUsd: number | null; quick: number | null; entry: CopyEntry | null; share: number | null; open: (token: TokenRef, side: 'buy' | 'sell', priceUsd: number | null, quick?: number, entry?: CopyEntry, share?: number | null) => void; close: () => void }>((set) => ({
  token: null,
  side: 'buy',
  priceUsd: null,
  quick: null,
  entry: null,
  share: null,
  open: (token, side, priceUsd, quick, entry, share) => set({ token, side, priceUsd, quick: quick ?? null, entry: entry ?? null, share: share ?? null }),
  close: () => set({ token: null }),
}));

// Which wallet-on-token the detail sheet shows.
// Coin quick-view sheet; seed shows the name and logo before the fetch lands.
export const useCoinSheet = create<{ address: string | null; seed: TokenRef | null; open: (address: string, seed?: TokenRef | null) => void; close: () => void }>((set) => ({
  address: null,
  seed: null,
  open: (address, seed) => {
    prefetchToken(address);
    set({ address, seed: seed ?? null });
  },
  close: () => set({ address: null }),
}));

export const useTradeDetail = create<{ wallet: string | null; token: TokenRef | null; open: (wallet: string, token: TokenRef) => void; close: () => void }>((set) => ({
  wallet: null,
  token: null,
  open: (wallet, token) => set({ wallet, token }),
  close: () => set({ wallet: null }),
}));

// What the share card shows. With a token: that trade's PnL card. Without: the wallet's profile card for `range`.
// pnlUsd/roi/sub are the copy-text fallback; the cards read live data. `at` is when it was opened.
// kind 'wallet': someone else's wallet to watch. PnL cards are only for your own wallet.
export type ShareData = { kind?: 'pnl' | 'wallet'; wallet: string; token: TokenRef | null; title?: string; pnlUsd: number; roi: number | null; sub: string; range?: '24h' | '7d' | '30d' | 'all' };
export const useShareCard = create<{ data: ShareData | null; at: number; open: (d: ShareData) => void; close: () => void }>((set) => ({
  data: null,
  at: 0,
  open: (data) => set({ data, at: Date.now() }),
  close: () => set({ data: null }),
}));
