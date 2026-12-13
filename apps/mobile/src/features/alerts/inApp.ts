import { create } from 'zustand';
import { money } from '@/features/tracker/copy';
import { ownsCoin } from './owned';

// Alerts while Mirra is open: a card at the top instead of a system banner. One shows at a time.
export type AlertAction = 'copy' | 'buy' | 'sell' | 'open';
export type AlertData = {
  kind?: 'trade' | 'price' | 'dump' | 'exit' | 'more';
  wallet?: string;
  mint?: string;
  symbol?: string;
  imageUrl?: string | null;
  side?: string;
  usd?: number;
  mcUsd?: number | null;
  share?: number | null; // sell share to fill, from your copy rules
  line?: string;
  cta?: AlertAction;
  ctaLabel?: string;
  danger?: boolean;
};
export type InAppAlert = { id: number; title: string; line: string; data: AlertData };

export const useInApp = create<{ list: InAppAlert[]; push: (a: Omit<InAppAlert, 'id'>) => void; drop: (id: number) => void }>((set) => ({
  list: [],
  push: (a) => set((s) => ({ list: [...s.list, { ...a, id: Date.now() + Math.random() }].slice(-5) })),
  drop: (id) => set((s) => ({ list: s.list.filter((x) => x.id !== id) })),
}));

export function inAppAlert(title: string, body: string, data: AlertData) {
  useInApp.getState().push({ title, line: data.line ?? body, data });
}

// Server pushes carry only the trade, so the line and button are filled in here.
export function inAppFromPush(c: { title: string | null; body: string | null; data?: Record<string, unknown> | null }) {
  const d = { ...((c.data ?? {}) as AlertData) };
  if (!d.cta && d.mint) {
    const sell = d.side === 'sell';
    d.cta = sell ? (ownsCoin(d.mint) ? 'sell' : 'open') : 'copy';
    d.ctaLabel = d.cta === 'sell' ? 'Sell' : d.cta === 'open' ? 'View' : 'Copy';
  }
  if (!d.line && d.usd) d.line = `${money(d.usd)}${d.mcUsd ? ` · ${money(d.mcUsd)} MC` : ''}`;
  inAppAlert(c.title ?? 'Mirra', c.body ?? '', d);
}
