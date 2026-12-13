import { create } from 'zustand';
import type { TokenRef } from '@mirra/core';
import { prefetchToken } from './prefetch';

// Which token the buy/sell sheet is open for.
// `quick` is a dollar amount: the sheet opens on the review step with it filled in.
// `entry` is the market cap a followed wallet bought at, to show how late a copy is.
// `copyOf` marks a copy trade, so it counts toward that wallet's daily limit.
export type CopyEntry = { who: string; mcUsd: number; maxLate?: number | null; copyOf?: string };
export const useTradeSheet = create<{ token: TokenRef | null; side: 'buy' | 'sell'; priceUsd: number | null; quick: number | null; entry: CopyEntry | null; open: (token: TokenRef, side: 'buy' | 'sell', priceUsd: number | null, quick?: number, entry?: CopyEntry) => void; close: () => void }>((set) => ({
  token: null,
  side: 'buy',
  priceUsd: null,
  quick: null,
  entry: null,
  open: (token, side, priceUsd, quick, entry) => set({ token, side, priceUsd, quick: quick ?? null, entry: entry ?? null }),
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

// What the PnL share card shows. A token card has the token; a wallet card has a title.
export type ShareData = { wallet: string; token: TokenRef | null; title?: string; pnlUsd: number; roi: number | null; sub: string };
export const useShareCard = create<{ data: ShareData | null; open: (d: ShareData) => void; close: () => void }>((set) => ({
  data: null,
  open: (data) => set({ data }),
  close: () => set({ data: null }),
}));
