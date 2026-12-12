import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { storage } from '@/shared/lib/storage';
import { knownName } from '@/features/wallet-profile/mock';

// Copy settings for one tracked wallet. Every copy still needs your signature.
export type CopyRules = {
  on: boolean;
  mode: 'fixed' | 'match'; // fixed dollars, or a share of their trade
  fixedUsd: number;
  matchPct: number;
  maxUsd: number; // cap per trade in match mode
  minTheirUsd: number; // ignore their buys under this
  sells: 'same' | 'all' | 'keep'; // when they sell
  maxLate: number | null; // warn past this much above their entry
  maxMcUsd: number | null; // skip coins bigger than this
  dailyUsd: number | null; // total copy spend per day
};

export const DEFAULT_RULES: CopyRules = {
  on: false,
  mode: 'fixed',
  fixedUsd: 50,
  matchPct: 0.05,
  maxUsd: 250,
  minTheirUsd: 100,
  sells: 'same',
  maxLate: 0.25,
  maxMcUsd: null,
  dailyUsd: 500,
};

const today = () => new Date().toISOString().slice(0, 10);

type TrackerState = {
  labels: Record<string, string>;
  rules: Record<string, CopyRules>;
  spent: Record<string, { day: string; usd: number }>;
  setLabel: (address: string, label: string | null) => void;
  setRules: (address: string, patch: Partial<CopyRules>) => void;
  recordCopy: (address: string, usd: number) => void;
  forget: (address: string) => void;
};

export const useTracker = create<TrackerState>()(
  persist(
    (set) => ({
      labels: {},
      rules: {},
      spent: {},
      setLabel: (a, label) =>
        set((s) => {
          const labels = { ...s.labels };
          if (label && label.trim()) labels[a] = label.trim().slice(0, 24);
          else delete labels[a];
          return { labels };
        }),
      setRules: (a, patch) => set((s) => ({ rules: { ...s.rules, [a]: { ...DEFAULT_RULES, ...s.rules[a], ...patch } } })),
      recordCopy: (a, usd) => set((s) => ({ spent: { ...s.spent, [a]: { day: today(), usd: (s.spent[a]?.day === today() ? s.spent[a].usd : 0) + usd } } })),
      forget: (a) =>
        set((s) => {
          const labels = { ...s.labels };
          const rules = { ...s.rules };
          delete labels[a];
          delete rules[a];
          return { labels, rules };
        }),
    }),
    { name: 'mirra.tracker', storage: createJSONStorage(() => storage) },
  ),
);

// Your label, else a known name (exchange etc.), else null.
export function useWalletLabel(address: string | null | undefined): string | null {
  const own = useTracker((s) => (address ? s.labels[address] : undefined));
  return own ?? (address ? knownName(address) : null) ?? null;
}

export function useCopyRules(address: string): CopyRules {
  const r = useTracker((s) => s.rules[address]);
  return r ?? DEFAULT_RULES;
}

export const spentToday = (s: TrackerState, a: string) => (s.spent[a]?.day === today() ? s.spent[a].usd : 0);
