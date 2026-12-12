import { create } from 'zustand';
import type { TokenRef } from '@mirra/core';

// Which token the buy/sell sheet is open for.
// `quick` is a dollar amount: the sheet opens on the review step with it filled in.
export const useTradeSheet = create<{ token: TokenRef | null; side: 'buy' | 'sell'; priceUsd: number | null; quick: number | null; open: (token: TokenRef, side: 'buy' | 'sell', priceUsd: number | null, quick?: number) => void; close: () => void }>((set) => ({
  token: null,
  side: 'buy',
  priceUsd: null,
  quick: null,
  open: (token, side, priceUsd, quick) => set({ token, side, priceUsd, quick: quick ?? null }),
  close: () => set({ token: null }),
}));

// Which wallet-on-token the detail sheet shows.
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
