import { createPublicKey, randomBytes, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import type { Db } from '../db/db.ts';
import { HttpError, Raw } from '../http/router.ts';
import { calls } from '../sources/fetch.ts';
import { heliusOut } from '../sources/helius.ts';
import { mirraFeeBps, type Placed } from '../market/swap.ts';
import { flags, saveFlags } from './flags.ts';

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const ID = /^[A-Za-z0-9-]{8,64}$/;
const DAY = 86_400_000;
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

// Admin wallets from ADMIN_WALLETS (comma separated). Empty = nobody can sign in.
const admins = () => (process.env.ADMIN_WALLETS ?? '').split(',').map((s) => s.trim()).filter((s) => ADDRESS.test(s));

// ---- app ping: one random id per install, the wallet connected right now

export function hello(db: Db, body: unknown) {
  const b = (body ?? {}) as { id?: unknown; wallet?: unknown; platform?: unknown; version?: unknown };
  if (typeof b.id !== 'string' || !ID.test(b.id)) throw new HttpError(400, 'bad_id', 'Bad install id');
  const wallet = typeof b.wallet === 'string' && ADDRESS.test(b.wallet) ? b.wallet : null;
  const platform = b.platform === 'android' || b.platform === 'ios' || b.platform === 'web' ? b.platform : 'other';
  const version = typeof b.version === 'string' ? b.version.slice(0, 20) : null;
  const now = Date.now();
  db.prepare(
    `INSERT INTO installs (id, wallet, platform, version, first_at, last_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET wallet = excluded.wallet, platform = excluded.platform, version = excluded.version, last_at = excluded.last_at`,
  ).run(b.id, wallet, platform, version, now, now);
  db.prepare('INSERT OR IGNORE INTO install_days (id, day) VALUES (?, ?)').run(b.id, day(now));
  if (wallet) db.prepare('INSERT INTO seen_wallets (wallet, first_at, last_at) VALUES (?, ?, ?) ON CONFLICT(wallet) DO UPDATE SET last_at = excluded.last_at').run(wallet, now, now);
  return { ok: true };
}

// ---- trades made through Mirra

export function recordTrade(db: Db, requestId: string, p: Placed, r: { ok: boolean; signature: string | null; error: string | null }) {
  db.prepare('INSERT OR REPLACE INTO app_trades (id, at, wallet, side, mint, usd, ok, fee_bps, error) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run(
    r.signature ?? requestId,
    Date.now(),
    p.wallet,
    p.side,
    p.mint,
    p.usd,
    r.ok ? 1 : 0,
    r.ok ? p.feeBps : 0,
    r.error ? r.error.slice(0, 200) : null,
  );
}

// ---- sign-in: the admin wallet signs a one-time message, the server checks the ed25519 signature

const nonces = new Map<string, { wallet: string; message: string; exp: number }>();
const sessions = new Map<string, { wallet: string; exp: number }>();

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58(s: string) {
  let n = 0n;
  for (const c of s) {
    const i = B58.indexOf(c);
    if (i < 0) throw new Error('bad base58');
    n = n * 58n + BigInt(i);
  }
  const out: number[] = [];
  while (n > 0n) {
    out.unshift(Number(n & 255n));
    n >>= 8n;
  }
  for (const c of s) {
    if (c !== '1') break;
    out.unshift(0);
  }
  return Buffer.from(out);
}

function signedBy(wallet: string, message: string, signatureB64: string) {
  try {
    const pub = base58(wallet);
    const sig = Buffer.from(signatureB64, 'base64');
    if (pub.length !== 32 || sig.length !== 64) return false;
    const key = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: pub.toString('base64url') }, format: 'jwk' });
    return verify(null, Buffer.from(message, 'utf8'), key, sig);
  } catch {
    return false;
  }
}

function prune() {
  const now = Date.now();
  for (const [k, v] of nonces) if (v.exp < now) nonces.delete(k);
  for (const [k, v] of sessions) if (v.exp < now) sessions.delete(k);
}

export function adminNonce(body: unknown) {
  const wallet = (body as { wallet?: unknown } | null)?.wallet;
  if (typeof wallet !== 'string' || !ADDRESS.test(wallet)) throw new HttpError(400, 'bad_wallet', 'Not a wallet address');
  if (!admins().includes(wallet)) throw new HttpError(403, 'not_admin', 'This wallet is not an admin.');
  prune();
  if (nonces.size > 200) throw new HttpError(429, 'busy', 'Too many sign-ins, wait a minute.');
  const nonce = randomBytes(16).toString('hex');
  const message = `Mirra admin sign-in\n\nWallet: ${wallet}\nNonce: ${nonce}\nIssued: ${new Date().toISOString()}`;
  nonces.set(nonce, { wallet, message, exp: Date.now() + 5 * 60_000 });
  return { nonce, message };
}

export function adminLogin(body: unknown) {
  const b = (body ?? {}) as { nonce?: unknown; signature?: unknown };
  const n = typeof b.nonce === 'string' ? nonces.get(b.nonce) : undefined;
  if (typeof b.nonce === 'string') nonces.delete(b.nonce);
  if (!n || n.exp < Date.now()) throw new HttpError(401, 'expired', 'Sign-in expired, try again.');
  if (!admins().includes(n.wallet)) throw new HttpError(403, 'not_admin', 'This wallet is not an admin.');
  if (typeof b.signature !== 'string' || !signedBy(n.wallet, n.message, b.signature)) throw new HttpError(401, 'bad_signature', 'Signature does not match.');
  const token = randomBytes(32).toString('hex');
  sessions.set(token, { wallet: n.wallet, exp: Date.now() + 12 * 3_600_000 });
  console.log('admin sign-in', n.wallet.slice(0, 6));
  return { token, wallet: n.wallet };
}

export function requireAdmin(req: IncomingMessage) {
  const h = req.headers.authorization ?? '';
  const s = h.startsWith('Bearer ') ? sessions.get(h.slice(7)) : undefined;
  if (!s || s.exp < Date.now() || !admins().includes(s.wallet)) throw new HttpError(401, 'signed_out', 'Sign in again.');
  return s.wallet;
}

// ---- switches

export function setFlags(db: Db, wallet: string, body: unknown) {
  const b = (body ?? {}) as { tradingPaused?: unknown; alertsPaused?: unknown; block?: unknown; unblock?: unknown };
  if (typeof b.tradingPaused === 'boolean') flags.tradingPaused = b.tradingPaused;
  if (typeof b.alertsPaused === 'boolean') flags.alertsPaused = b.alertsPaused;
  if (b.block !== undefined) {
    if (typeof b.block !== 'string' || !ADDRESS.test(b.block)) throw new HttpError(400, 'bad_mint', 'Not a token address');
    flags.blocked.add(b.block);
  }
  if (typeof b.unblock === 'string') flags.blocked.delete(b.unblock);
  saveFlags(db);
  console.log('admin', wallet.slice(0, 6), 'set', JSON.stringify(b));
  return flagsView(db);
}

function flagsView(db: Db) {
  const sym = db.prepare('SELECT symbol FROM tokens WHERE mint = ?');
  return {
    tradingPaused: flags.tradingPaused,
    alertsPaused: flags.alertsPaused,
    blocked: [...flags.blocked].map((mint) => ({ mint, symbol: (sym.get(mint) as { symbol: string | null } | undefined)?.symbol ?? null })),
  };
}

// ---- numbers for the page

const started = Date.now();
const one = (db: Db, sql: string, ...args: (string | number)[]) => Number((db.prepare(sql).get(...args) as { n: number | null } | undefined)?.n ?? 0);

export function adminStats(db: Db) {
  const now = Date.now();
  const since = (ms: number) => now - ms;

  const days: { day: string; active: number; new: number }[] = [];
  for (let i = 13; i >= 0; i--) days.push({ day: day(now - i * DAY), active: 0, new: 0 });
  const first = days[0]!.day;
  for (const r of db.prepare('SELECT day, COUNT(*) AS n FROM install_days WHERE day >= ? GROUP BY day').all(first) as { day: string; n: number }[]) {
    const d = days.find((x) => x.day === r.day);
    if (d) d.active = r.n;
  }
  for (const r of db.prepare("SELECT strftime('%Y-%m-%d', first_at / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM installs WHERE first_at >= ? GROUP BY day").all(Date.parse(first)) as { day: string; n: number }[]) {
    const d = days.find((x) => x.day === r.day);
    if (d) d.new = r.n;
  }

  const tradeTotals = (from: number) => {
    const r = db.prepare('SELECT COUNT(*) AS n, SUM(ok) AS ok, SUM(CASE WHEN ok = 1 THEN usd END) AS vol, COUNT(DISTINCT CASE WHEN ok = 1 THEN wallet END) AS traders FROM app_trades WHERE at >= ?').get(from) as {
      n: number;
      ok: number | null;
      vol: number | null;
      traders: number;
    };
    return { count: r.n, landed: r.ok ?? 0, volumeUsd: r.vol ?? 0, traders: r.traders };
  };

  return {
    at: now,
    users: {
      installs: one(db, 'SELECT COUNT(*) AS n FROM installs'),
      connected: one(db, 'SELECT COUNT(DISTINCT wallet) AS n FROM installs WHERE wallet IS NOT NULL'),
      walletsEver: one(db, 'SELECT COUNT(*) AS n FROM seen_wallets'),
      active24h: one(db, 'SELECT COUNT(*) AS n FROM installs WHERE last_at >= ?', since(DAY)),
      active7d: one(db, 'SELECT COUNT(*) AS n FROM installs WHERE last_at >= ?', since(7 * DAY)),
      new24h: one(db, 'SELECT COUNT(*) AS n FROM installs WHERE first_at >= ?', since(DAY)),
      platforms: db.prepare('SELECT platform, COUNT(*) AS n FROM installs GROUP BY platform ORDER BY n DESC').all() as { platform: string; n: number }[],
      days,
      recent: db.prepare('SELECT wallet, platform, version, first_at AS firstAt, last_at AS lastAt FROM installs ORDER BY last_at DESC LIMIT 10').all(),
    },
    trades: {
      day: tradeTotals(since(DAY)),
      all: tradeTotals(0),
      recent: db
        .prepare('SELECT t.at, t.wallet, t.side, t.mint, t.usd, t.ok, t.error, k.symbol FROM app_trades t LEFT JOIN tokens k ON k.mint = t.mint ORDER BY t.at DESC LIMIT 10')
        .all(),
      topTokens: db
        .prepare('SELECT t.mint, k.symbol, COUNT(*) AS n, SUM(t.usd) AS volumeUsd FROM app_trades t LEFT JOIN tokens k ON k.mint = t.mint WHERE t.ok = 1 GROUP BY t.mint ORDER BY volumeUsd DESC LIMIT 5')
        .all(),
    },
    alerts: {
      phones: one(db, 'SELECT COUNT(*) AS n FROM devices'),
      follows: one(db, 'SELECT COUNT(*) AS n FROM device_follows'),
      topWallets: db.prepare('SELECT wallet, COUNT(*) AS n FROM device_follows GROUP BY wallet ORDER BY n DESC LIMIT 5').all(),
    },
    system: {
      upSince: started,
      heliusOut: heliusOut(),
      feeBps: mirraFeeBps(),
      callsToday: [...calls.byHost].map(([host, n]) => ({ host, n })).sort((a, b) => b.n - a.n),
    },
    flags: flagsView(db),
  };
}

// ---- the page itself (plain HTML + one script, served from this folder)

const file = (name: string) => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8');
export const adminPage = () => new Raw('text/html; charset=utf-8', file('page.html'));
export const adminScript = () => new Raw('text/javascript; charset=utf-8', file('page.js'));
