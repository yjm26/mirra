import type { Db } from '../db/db.ts';

// Admin switches, kept in the settings table and read on every trade and alert round.
export const flags = { tradingPaused: false, alertsPaused: false, blocked: new Set<string>() };

export function loadFlags(db: Db) {
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string }[];
  const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  flags.tradingPaused = v.tradingPaused === '1';
  flags.alertsPaused = v.alertsPaused === '1';
  flags.blocked = new Set(v.blocked ? (JSON.parse(v.blocked) as string[]) : []);
}

export function saveFlags(db: Db) {
  const put = db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)');
  put.run('tradingPaused', flags.tradingPaused ? '1' : '0');
  put.run('alertsPaused', flags.alertsPaused ? '1' : '0');
  put.run('blocked', JSON.stringify([...flags.blocked]));
}
