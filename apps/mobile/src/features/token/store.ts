import { create } from 'zustand';
import type { TokenRef } from '@mirra/core';

// Which token the buy/sell sheet is open for.
export const useTradeSheet = create<{ token: TokenRef | null; side: 'buy' | 'sell'; priceUsd: number | null; open: (token: TokenRef, side: 'buy' | 'sell', priceUsd: number | null) => void; close: () => void }>((set) => ({
  token: null,
  side: 'buy',
  priceUsd: null,
  open: (token, side, priceUsd) => set({ token, side, priceUsd }),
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
