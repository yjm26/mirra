import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { TokenRef } from '@mirra/core';
import { storage } from '@/shared/lib/storage';
import { shortAddress } from '@/shared/lib/format';
import { toast } from '@/shared/ui/Toast';
import { knownName } from '@/features/wallet-profile/mock';
import { useTracker } from '@/features/tracker/store';

export type SafetyPrefs = {
  minLiqUsd: number | null;
  minAgeHours: number | null;
  maxTop10Pct: number | null;
  maxDevPct: number | null;
  requireRevoked: boolean;
  checkSellPressure: boolean;
  minGtScore: number | null;
};

export const SAFETY_PRESETS = {
  trench: { minLiqUsd: 10_000, minAgeHours: null, maxTop10Pct: 35, maxDevPct: 5, requireRevoked: true, checkSellPressure: true, minGtScore: null },
  balanced: { minLiqUsd: 25_000, minAgeHours: 6, maxTop10Pct: 30, maxDevPct: 5, requireRevoked: true, checkSellPressure: true, minGtScore: 50 },
  strict: { minLiqUsd: 100_000, minAgeHours: 24, maxTop10Pct: 25, maxDevPct: 2, requireRevoked: true, checkSellPressure: true, minGtScore: 65 },
} as const satisfies Record<string, SafetyPrefs>;

export type PriceAlert = {
  id: string;
  mint: string;
  symbol: string;
  imageUrl: string | null;
  direction: 'above' | 'below';
  targetPriceUsd: number;
  createdPriceUsd: number;
  triggered?: boolean;
};

type SessionState = {
  onboarded: boolean;
  walletAddress: string | null;
  username: string | null;
  followed: string[];
  muted: string[];
  watchlist: TokenRef[];
  priceAlerts: PriceAlert[];
  safetyPrefs: SafetyPrefs;
  minAlertUsd: number;
  dumpAlertsEnabled: boolean;
  quickBuyUsd: number;
  slippage: number;
  joinedAt: number | null;
  finishOnboarding: () => void;
  setWallet: (address: string | null) => void;
  setUsername: (name: string) => void;
  followMany: (addresses: string[]) => void;
  toggleFollow: (address: string) => void;
  toggleMute: (address: string) => void;
  toggleWatch: (token: TokenRef) => void;
  addPriceAlert: (a: Omit<PriceAlert, 'id'>) => void;
  removePriceAlert: (id: string) => void;
  markPriceAlert: (id: string) => void;
  setSafetyPrefs: (patch: Partial<SafetyPrefs>) => void;
  setMinAlertUsd: (v: number) => void;
  setDumpAlertsEnabled: (v: boolean) => void;
  setQuickBuyUsd: (v: number) => void;
  setSlippage: (v: number) => void;
  reset: () => void;
};

const initial = { onboarded: false, walletAddress: null, username: null as string | null, followed: [] as string[], muted: [] as string[], watchlist: [] as TokenRef[], priceAlerts: [] as PriceAlert[], safetyPrefs: { ...SAFETY_PRESETS.balanced } as SafetyPrefs, minAlertUsd: 1000, dumpAlertsEnabled: true, quickBuyUsd: 50, slippage: 0.01, joinedAt: null as number | null };

const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export const useSession = create<SessionState>()(
  persist(
    (set, get) => ({
      ...initial,
      finishOnboarding: () => set((s) => ({ onboarded: true, joinedAt: s.joinedAt ?? Date.now() })),
      setWallet: (walletAddress) => set({ walletAddress }),
      setUsername: (username) => set({ username }),
      followMany: (a) => set((s) => ({ followed: [...new Set([...s.followed, ...a])] })),
      // Every Track button confirms with a toast.
      toggleFollow: (a) => {
        const on = !get().followed.includes(a);
        set((s) => ({ followed: toggle(s.followed, a) }));
        const name = useTracker.getState().labels[a] ?? knownName(a) ?? shortAddress(a);
        if (on) toast.ok(`Tracking ${name}`, 'Added to your Tracker');
        else toast.ok(`Stopped tracking ${name}`);
      },
      toggleMute: (a) => {
        const willMute = !get().muted.includes(a);
        set((s) => ({ muted: toggle(s.muted, a) }));
        const name = useTracker.getState().labels[a] ?? knownName(a) ?? shortAddress(a);
        if (willMute) toast.ok('Alerts muted', name);
        else toast.ok('Alerts enabled', name);
      },
      toggleWatch: (token) => {
        const list = get().watchlist ?? [];
        const exists = list.some((t) => t.address === token.address);
        set({ watchlist: exists ? list.filter((t) => t.address !== token.address) : [token, ...list] });
        if (exists) toast.ok(`Removed ${token.symbol}`, 'Removed from watchlist');
        else toast.ok(`Added ${token.symbol}`, 'Added to watchlist');
      },
      addPriceAlert: (a) => {
        const id = `${a.mint}:${Date.now()}`;
        set((s) => ({ priceAlerts: [{ ...a, id }, ...(s.priceAlerts ?? [])].slice(0, 30) }));
        toast.ok(`Alert set for ${a.symbol}`, `${a.direction === 'above' ? 'Above' : 'Below'} target`);
      },
      removePriceAlert: (id) => {
        set((s) => ({ priceAlerts: (s.priceAlerts ?? []).filter((x) => x.id !== id) }));
        toast.ok('Alert removed');
      },
      markPriceAlert: (id) =>
        set((s) => ({ priceAlerts: (s.priceAlerts ?? []).map((x) => (x.id === id ? { ...x, triggered: true } : x)) })),
      setSafetyPrefs: (patch) => set((s) => ({ safetyPrefs: { ...(s.safetyPrefs ?? SAFETY_PRESETS.balanced), ...patch } })),
      setMinAlertUsd: (minAlertUsd) => set({ minAlertUsd }),
      setDumpAlertsEnabled: (dumpAlertsEnabled) => set({ dumpAlertsEnabled }),
      setQuickBuyUsd: (quickBuyUsd) => set({ quickBuyUsd }),
      setSlippage: (slippage) => set({ slippage }),
      reset: () => set({ ...initial }),
    }),
    {
      name: 'mirra.session',
      storage: createJSONStorage(() => storage),
    },
  ),
);

// True once saved state has loaded from storage.
export function useSessionHydrated() {
  const [done, setDone] = useState(() => useSession.persist.hasHydrated());
  useEffect(() => {
    if (useSession.persist.hasHydrated()) setDone(true);
    return useSession.persist.onFinishHydration(() => setDone(true));
  }, []);
  return done;
}
