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
  tp: number | null; // alert to sell at this gain (1 = 2x)
  sl: number | null; // alert to sell at this loss (0.3 = -30%)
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
  tp: 1,
  sl: 0.3,
};

// One tap fills every rule; any number can be changed after.
export const PRESETS = {
  safe: { mode: 'fixed', fixedUsd: 25, minTheirUsd: 500, sells: 'all', maxLate: 0.1, maxMcUsd: null, dailyUsd: 100, tp: 1, sl: 0.2 },
  balanced: { mode: 'fixed', fixedUsd: 50, minTheirUsd: 100, sells: 'same', maxLate: 0.25, maxMcUsd: null, dailyUsd: 500, tp: 2, sl: 0.3 },
  degen: { mode: 'fixed', fixedUsd: 100, minTheirUsd: 0, sells: 'same', maxLate: 0.5, maxMcUsd: null, dailyUsd: 1000, tp: 9, sl: 0.5 },
} as const satisfies Record<string, Partial<CopyRules>>;
export type PresetName = keyof typeof PRESETS;

export function presetOf(r: CopyRules): PresetName | null {
  for (const [k, p] of Object.entries(PRESETS) as [PresetName, Partial<CopyRules>][]) {
    if ((Object.keys(p) as (keyof CopyRules)[]).every((key) => r[key] === p[key])) return k;
  }
  return null;
}

// A coin bought by copying, kept to watch take profit and stop loss.
export type Copy = { id: string; wallet: string; mint: string; symbol: string; imageUrl: string | null; usd: number; entryPrice: number; at: number; alerted: 'tp' | 'sl' | null };

const today = () => new Date().toISOString().slice(0, 10);

type TrackerState = {
  labels: Record<string, string>;
  rules: Record<string, CopyRules>;
  spent: Record<string, { day: string; usd: number }>;
  copies: Copy[];
  addCopy: (c: Omit<Copy, 'id' | 'at' | 'alerted'>) => void;
  markCopy: (id: string, alerted: Copy['alerted']) => void;
  closeCopies: (mint: string) => void;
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
      copies: [],
      addCopy: (c) => set((s) => ({ copies: [{ ...c, id: `${c.mint}:${Date.now()}`, at: Date.now(), alerted: null }, ...s.copies].slice(0, 30) })),
      markCopy: (id, alerted) => set((s) => ({ copies: s.copies.map((c) => (c.id === id ? { ...c, alerted } : c)) })),
      closeCopies: (mint) => set((s) => ({ copies: s.copies.filter((c) => c.mint !== mint) })),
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
  // Rules saved before a field existed get its default.
  return r ? { ...DEFAULT_RULES, ...r } : DEFAULT_RULES;
}

export const spentToday = (s: TrackerState, a: string) => (s.spent[a]?.day === today() ? s.spent[a].usd : 0);
