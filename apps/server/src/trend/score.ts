// Trending indicators. Pure, so tests run without keys.
export const TREND = {
  freshDays: 7, // a wallet whose first transaction is newer than this is "fresh"
  sample: 40, // latest buyers checked per coin
};

// Mindshare: unique 24h buyers, with the busiest coin as 100%.
export function mindshare(buyers: (number | null)[]) {
  const max = Math.max(0, ...buyers.map((b) => b ?? 0));
  return buyers.map((b) => (b === null || max === 0 ? null : b / max));
}

export type Age = { firstTs: number | null; old: boolean };

// Fresh only when the whole history was read and it starts inside the window.
export const isFresh = (a: Age, now = Date.now()) => !a.old && a.firstTs !== null && a.firstTs > now - TREND.freshDays * 86_400_000;

export function freshShare(ages: Age[], now = Date.now()) {
  if (!ages.length) return null;
  return ages.filter((a) => isFresh(a, now)).length / ages.length;
}
