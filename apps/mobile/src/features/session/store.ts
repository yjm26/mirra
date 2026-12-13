import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storage } from '@/shared/lib/storage';
import { shortAddress } from '@/shared/lib/format';
import { toast } from '@/shared/ui/Toast';
import { knownName } from '@/features/wallet-profile/mock';
import { useTracker } from '@/features/tracker/store';

type SessionState = {
  onboarded: boolean;
  walletAddress: string | null;
  username: string | null;
  followed: string[];
  muted: string[];
  minAlertUsd: number;
  quickBuyUsd: number;
  slippage: number;
  joinedAt: number | null;
  finishOnboarding: () => void;
  setWallet: (address: string | null) => void;
  setUsername: (name: string) => void;
  followMany: (addresses: string[]) => void;
  toggleFollow: (address: string) => void;
  toggleMute: (address: string) => void;
  setMinAlertUsd: (v: number) => void;
  setQuickBuyUsd: (v: number) => void;
  setSlippage: (v: number) => void;
  reset: () => void;
};

const initial = { onboarded: false, walletAddress: null, username: null as string | null, followed: [] as string[], muted: [] as string[], minAlertUsd: 1000, quickBuyUsd: 50, slippage: 0.01, joinedAt: null as number | null };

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
      toggleMute: (a) => set((s) => ({ muted: toggle(s.muted, a) })),
      setMinAlertUsd: (minAlertUsd) => set({ minAlertUsd }),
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
