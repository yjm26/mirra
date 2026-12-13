import { HttpError } from '../http/router.ts';
import type { Db } from '../db/db.ts';
import { flags } from '../admin/flags.ts';
import { getTokens } from '../wallets/tokens.ts';
import { syncWallet } from '../wallets/sync.ts';
import { buildMessages, short, type NewSwap, type PushMessage } from './messages.ts';

// Push alerts: phones register their Expo push token with the wallets they follow; a watcher
// syncs those wallets every minute and pushes each new trade over the phone's minimum.
export const PUSH = {
  everyMs: 60_000,
  maxWallets: 200, // per round
  maxFollows: 100, // per phone
  expoUrl: 'https://exp.host/--/api/v2/push/send',
};

const TOKEN = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/;
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function registerDevice(db: Db, body: unknown) {
  const b = (body ?? {}) as { token?: unknown; wallets?: unknown; minUsd?: unknown };
  if (typeof b.token !== 'string' || !TOKEN.test(b.token)) throw new HttpError(400, 'bad_token', 'Not an Expo push token');
  const wallets = Array.isArray(b.wallets) ? [...new Set(b.wallets.filter((w): w is string => typeof w === 'string' && ADDRESS.test(w)))].slice(0, PUSH.maxFollows) : [];
  const minUsd = typeof b.minUsd === 'number' && b.minUsd >= 0 ? b.minUsd : 1000;
  const now = Date.now();
  db.exec('BEGIN');
  db.prepare('INSERT INTO devices VALUES (?,?,?) ON CONFLICT(token) DO UPDATE SET min_usd = excluded.min_usd, updated_at = excluded.updated_at').run(b.token, minUsd, now);
  db.prepare('DELETE FROM device_follows WHERE token = ?').run(b.token);
  const ins = db.prepare('INSERT OR IGNORE INTO device_follows VALUES (?,?)');
  for (const w of wallets) ins.run(b.token, w);
  // Start watching from now, so a new follow never fires for old trades.
  const watch = db.prepare('INSERT OR IGNORE INTO watch VALUES (?,?)');
  for (const w of wallets) watch.run(w, now);
  db.exec('COMMIT');
  return { ok: true, following: wallets.length };
}

export function unregisterDevice(db: Db, token: string) {
  db.prepare('DELETE FROM device_follows WHERE token = ?').run(token);
  db.prepare('DELETE FROM devices WHERE token = ?').run(token);
}

async function send(db: Db, messages: PushMessage[]) {
  for (let i = 0; i < messages.length; i += 100) {
    const batch = messages.slice(i, i + 100);
    const res = await fetch(PUSH.expoUrl, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(batch) });
    const json = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
    json?.data?.forEach((t, j) => {
      if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered') unregisterDevice(db, batch[j]!.to);
    });
  }
}

async function round(db: Db) {
  const wallets = (db.prepare('SELECT DISTINCT wallet FROM device_follows LIMIT ?').all(PUSH.maxWallets) as { wallet: string }[]).map((r) => r.wallet);
  for (const wallet of wallets) {
    try {
      await syncWallet(db, wallet, true);
      const last = (db.prepare('SELECT last_ts FROM watch WHERE wallet = ?').get(wallet) as { last_ts: number } | undefined)?.last_ts ?? Date.now();
      const fresh = db.prepare('SELECT wallet, mint, side, usd, amount, ts FROM swaps WHERE wallet = ? AND ts > ? ORDER BY ts').all(wallet, last) as NewSwap[];
      if (!fresh.length) continue;
      db.prepare('UPDATE watch SET last_ts = ? WHERE wallet = ?').run(Math.max(...fresh.map((s) => s.ts)), wallet);
      const devices = (db.prepare('SELECT d.token, d.min_usd AS minUsd FROM devices d JOIN device_follows f ON f.token = d.token WHERE f.wallet = ?').all(wallet) as { token: string; minUsd: number }[]);
      const tokens = await getTokens(db, [...new Set(fresh.map((s) => s.mint))]);
      const msgs = buildMessages(
        fresh,
        devices,
        (m) => tokens.get(m)?.symbol ?? m.slice(0, 4),
        (s) => {
          const t = tokens.get(s.mint);
          return t?.supply && s.amount ? (s.usd / s.amount) * t.supply : null;
        },
      );
      if (msgs.length) {
        await send(db, msgs);
        console.log(`push ${msgs.length} for ${short(wallet)}`);
      }
    } catch (e) {
      console.warn('push round', short(wallet), (e as Error).message);
    }
  }
}

export function startWatcher(db: Db) {
  let busy = false;
  const tick = async () => {
    if (busy || flags.alertsPaused) return;
    busy = true;
    try {
      await round(db);
    } finally {
      busy = false;
    }
  };
  setInterval(() => void tick(), PUSH.everyMs).unref();
}
