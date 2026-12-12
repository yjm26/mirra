import { config } from '../config.ts';
import type { Db } from '../db/db.ts';
import { parseTxs, signatures, txPage, type HeliusTx } from '../sources/helius.ts';
import { priceAt, solUsdSeries } from '../sources/coingecko.ts';
import { parseTx, SOL } from './parse.ts';

type SyncRow = { wallet: string; newest_sig: string | null; oldest_sig: string | null; oldest_ts: number | null; complete: number; tx_count: number; synced_at: number; first_seen: number | null; funder: string | null; funder_amount: number | null; origin_checked_at: number | null };

const inflight = new Map<string, Promise<void>>();

// Answer from saved history when there is some, and refresh in the background.
export function syncFresh(db: Db, wallet: string) {
  const st = syncState(db, wallet);
  const job = syncWallet(db, wallet);
  if (st?.newest_sig) {
    job.catch((e: Error) => console.warn('refresh failed', wallet.slice(0, 6), e.message));
    return Promise.resolve();
  }
  return job;
}

export const syncState = (db: Db, wallet: string) => db.prepare('SELECT * FROM wallet_sync WHERE wallet = ?').get(wallet) as SyncRow | undefined;

// Pulls the wallet's history into SQLite: the last 30 days the first time, only newer txs after that.
export function syncWallet(db: Db, wallet: string, force = false) {
  const st = syncState(db, wallet);
  if (!force && st && Date.now() - st.synced_at < config.syncTtlMs) return Promise.resolve();
  const running = inflight.get(wallet);
  if (running) return running;
  const p = doSync(db, wallet, st)
    .then(() => {
      const now = syncState(db, wallet);
      if (now && !now.complete) void backfill(db, wallet);
    })
    .finally(() => inflight.delete(wallet));
  inflight.set(wallet, p);
  return p;
}

function store(db: Db, wallet: string, txs: HeliusTx[], series: [number, number][]) {
  const insSwap = db.prepare('INSERT OR IGNORE INTO swaps VALUES (?,?,?,?,?,?,?,?,?,?)');
  const insTransfer = db.prepare('INSERT OR IGNORE INTO transfers VALUES (?,?,?,?,?,?,?)');
  db.exec('BEGIN');
  for (const tx of txs) {
    const { swaps, transfers } = parseTx(tx, wallet, priceAt(series, tx.timestamp * 1000));
    for (const s of swaps) insSwap.run(wallet, s.signature, s.ts, s.mint, s.side, s.amount, s.quote, s.quoteAmount, s.usd, s.venue);
    for (const t of transfers) insTransfer.run(wallet, t.signature, t.ts, t.direction, t.counterparty, t.mint, t.amount);
  }
  db.exec('COMMIT');
}

const backfilling = new Set<string>();

// Busy wallets: keep reading older pages in the background until the 30-day window is covered.
async function backfill(db: Db, wallet: string) {
  if (backfilling.has(wallet)) return;
  backfilling.add(wallet);
  try {
    const series = await solUsdSeries();
    const cutoff = Date.now() - config.windowDays * 86_400_000;
    let st = syncState(db, wallet);
    for (let page = 0; page < config.backfillPages && st?.oldest_sig && !st.complete; page++) {
      const txs = await txPage(wallet, { before: st.oldest_sig, priority: 'low' });
      const last = txs.at(-1);
      if (txs.length) store(db, wallet, txs, series);
      const done = !last || txs.length < 100 || last.timestamp * 1000 < cutoff;
      db.prepare('UPDATE wallet_sync SET oldest_sig = ?, oldest_ts = ?, complete = ?, tx_count = tx_count + ? WHERE wallet = ?').run(
        last?.signature ?? st.oldest_sig, last ? last.timestamp * 1000 : st.oldest_ts, done ? 1 : 0, txs.length, wallet,
      );
      st = syncState(db, wallet);
    }
  } catch (e) {
    console.warn('backfill stopped', wallet.slice(0, 6), (e as Error).message);
  } finally {
    backfilling.delete(wallet);
  }
}

async function doSync(db: Db, wallet: string, st: SyncRow | undefined) {
  const series = await solUsdSeries();
  const cutoff = Date.now() - config.windowDays * 86_400_000;

  const fresh = !st?.newest_sig;
  let before: string | undefined;
  let newest = st?.newest_sig ?? null;
  let oldest = st?.oldest_ts ?? null;
  let oldestSig = st?.oldest_sig ?? null;
  let complete = st?.complete ?? 0;
  let count = 0;

  for (let page = 0; page < config.maxPages; page++) {
    const txs: HeliusTx[] = await txPage(wallet, { before, until: st?.newest_sig ?? undefined });
    if (!txs.length) {
      if (fresh) complete = 1;
      break;
    }
    if (page === 0) newest = txs[0]!.signature;
    store(db, wallet, txs, series);
    count += txs.length;
    const last = txs.at(-1)!;
    if (fresh) {
      oldest = last.timestamp * 1000;
      oldestSig = last.signature;
    }
    before = last.signature;
    if (fresh && last.timestamp * 1000 < cutoff) {
      complete = 1;
      break;
    }
    if (txs.length < 100) {
      if (fresh) complete = 1;
      break;
    }
  }

  db.prepare(
    `INSERT INTO wallet_sync (wallet, newest_sig, oldest_sig, oldest_ts, complete, tx_count, synced_at) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(wallet) DO UPDATE SET newest_sig = excluded.newest_sig, oldest_sig = excluded.oldest_sig, oldest_ts = excluded.oldest_ts,
       complete = excluded.complete, tx_count = wallet_sync.tx_count + excluded.tx_count, synced_at = excluded.synced_at`,
  ).run(wallet, newest, oldestSig, oldest, complete, count, Date.now());
}

// Wallet origin: walks signatures back to the first one (up to 10k), then reads who sent the first SOL.
export async function syncOrigin(db: Db, wallet: string) {
  const st = syncState(db, wallet);
  if (st?.origin_checked_at && Date.now() - st.origin_checked_at < 7 * 86_400_000) return;
  let before: string | undefined;
  let last: { signature: string; blockTime: number | null }[] = [];
  let reached = false;
  for (let i = 0; i < 10; i++) {
    const page = await signatures(wallet, before);
    if (!page.length) {
      reached = true;
      break;
    }
    last = page;
    before = page.at(-1)!.signature;
    if (page.length < 1000) {
      reached = true;
      break;
    }
  }
  let firstSeen: number | null = null;
  let funder: string | null = null;
  let amount: number | null = null;
  if (reached && last.length) {
    const firsts = last.slice(-5).reverse();
    firstSeen = (firsts[0]!.blockTime ?? 0) * 1000 || null;
    const txs = (await parseTxs(firsts.map((s) => s.signature))).sort((a, b) => a.timestamp - b.timestamp);
    for (const tx of txs) {
      const n = tx.nativeTransfers.find((x) => x.toUserAccount === wallet && x.fromUserAccount !== wallet && x.amount >= 1e7);
      const t = n ? null : tx.tokenTransfers.find((x) => x.toUserAccount === wallet && x.mint === SOL && x.fromUserAccount !== wallet);
      if (n || t) {
        funder = n?.fromUserAccount ?? t!.fromUserAccount;
        amount = n ? n.amount / 1e9 : t!.tokenAmount;
        break;
      }
    }
  }
  db.prepare(
    `INSERT INTO wallet_sync (wallet, synced_at, first_seen, funder, funder_amount, origin_checked_at) VALUES (?,0,?,?,?,?)
     ON CONFLICT(wallet) DO UPDATE SET first_seen = excluded.first_seen, funder = excluded.funder, funder_amount = excluded.funder_amount, origin_checked_at = excluded.origin_checked_at`,
  ).run(wallet, firstSeen, funder, amount, Date.now());
}
