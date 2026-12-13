const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const usdTiny = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumSignificantDigits: 3 });

// Deterministic compact formatter (Hermes on Android ignores Intl currency compact notation).
function compactUnit(abs: number): string {
  const fmt = (n: number, suffix: string) => `${Number(n.toFixed(1))}${suffix}`;
  if (abs >= 1e12) return fmt(abs / 1e12, 'T');
  if (abs >= 1e9) return fmt(abs / 1e9, 'B');
  if (abs >= 1e6) return fmt(abs / 1e6, 'M');
  if (abs >= 1e3) return fmt(abs / 1e3, 'K');
  return String(Math.round(abs * 10) / 10);
}

// Memecoin prices like $0.0000189 keep 3 significant digits.
export const formatUsd = (v: number, compact = false) => {
  if (v !== 0 && Math.abs(v) < 1) return usdTiny.format(v);
  if (compact && Math.abs(v) >= 1_000) return `${v < 0 ? '-' : ''}$${compactUnit(Math.abs(v))}`;
  return usd.format(v);
};

export const formatSignedUsd = (v: number, compact = false) =>
  `${v > 0 ? '+' : v < 0 ? '−' : ''}${formatUsd(Math.abs(v), compact)}`;

export const formatPct = (v: number, digits = 0) => `${(v * 100).toFixed(digits)}%`;

export const shortAddress = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

export function timeAgo(ts: number, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

// SOL amounts: small balances stay readable (0.041 SOL, not 0).
export const formatSol = (v: number) => (Math.abs(v) >= 1000 ? formatCount(v) : v.toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) >= 100 ? 1 : Math.abs(v) >= 1 ? 2 : 4 }));

export const formatCount = (v: number) => (Math.abs(v) < 1000 ? String(Math.round(v * 10) / 10) : `${v < 0 ? '-' : ''}${compactUnit(Math.abs(v))}`);

export const formatSignedPct = (v: number, digits = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toLocaleString('en-US', { maximumFractionDigits: digits })}%`;

export const formatDuration = (mins: number) => (mins < 60 ? `${Math.round(mins)}m` : mins < 1440 ? `${Math.floor(mins / 60)}h ${Math.round(mins % 60)}m` : `${Math.floor(mins / 1440)}d ${Math.round((mins % 1440) / 60)}h`);
