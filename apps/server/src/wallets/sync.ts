import { config } from '../config.ts';
import type { Db } from '../db/db.ts';
import { parseTxs, signatures } from '../sources/helius.ts';
import { walletTrades, type CgTrade } from '../sources/coingecko.ts';
import { SOL } from './parse.ts';
import { tradeSwaps } from './cgswaps.ts';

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
  if (!force && st && Date.now() - st.synced_at < config.syncTtlMs) {
    if (!st.complete) void backfill(db, wallet);
    return Promise.resolve();
  }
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

function store(db: Db, wallet: string, trades: CgTrade[]) {
  const ins = db.prepare('INSERT OR IGNORE INTO swaps VALUES (?,?,?,?,?,?,?,?,?,?)');
  db.exec('BEGIN');
  for (const t of trades) for (const s of tradeSwaps(t)) ins.run(wallet, s.signature, s.ts, s.mint, s.side, s.amount, s.quote, s.quoteAmount, s.usd, s.venue);
  db.exec('COMMIT');
}

const backfilling = new Set<string>();

// Busy wallets: read older pages in the background, saving every 2 pages so each look shows more,
// until the 30-day window is covered or the wallet passes the trade cap (bots).
async function backfill(db: Db, wallet: string) {
  if (backfilling.has(wallet)) return;
  backfilling.add(wallet);
  try {
    const cutoff = Date.now() - config.windowDays * 86_400_000;
    for (let read = 0; read < config.backfillPages; read += 2) {
      const st = syncState(db, wallet);
      if (!st?.oldest_ts || st.complete || st.tx_count >= config.maxTrades) return;
      // +1 min: the oldest minute may hold trades the last page cut off; duplicates are ignored.
      const { trades, more } = await walletTrades(wallet, cutoff, st.oldest_ts + 60_000, 2);
      store(db, wallet, trades);
      const oldest = trades.length ? Date.parse(trades.at(-1)!.attributes.block_timestamp) : st.oldest_ts;
      db.prepare('UPDATE wallet_sync SET oldest_ts = ?, complete = ?, tx_count = tx_count + ? WHERE wallet = ?').run(more ? Math.min(oldest, st.oldest_ts) : cutoff, more ? 0 : 1, trades.length, wallet);
      if (!more) return;
    }
  } catch (e) {
    console.warn('backfill stopped', wallet.slice(0, 6), (e as Error).message);
  } finally {
    backfilling.delete(wallet);
  }
}

// Trades come from CoinGecko on-chain data: the last 30 days the first time, then only newer ones.
async function doSync(db: Db, wallet: string, st: SyncRow | undefined) {
  const now = Date.now();
  const cutoff = now - config.windowDays * 86_400_000;
  const fresh = !st?.newest_sig;
  const newestTs = fresh ? null : (db.prepare('SELECT MAX(ts) AS ts FROM swaps WHERE wallet = ?').get(wallet) as { ts: number | null }).ts;
  const from = fresh ? cutoff : Math.max(cutoff, (newestTs ?? st!.synced_at) - 10 * 60_000);
  const { trades, more } = await walletTrades(wallet, from, now, fresh ? config.maxPages : 3);
  store(db, wallet, trades);

  const newest = trades[0]?.attributes.tx_hash ?? st?.newest_sig ?? 'none';
  const oldestTs = fresh ? (more && trades.length ? Date.parse(trades.at(-1)!.attributes.block_timestamp) : cutoff) : (st?.oldest_ts ?? cutoff);
  const complete = fresh ? (more ? 0 : 1) : (st?.complete ?? 1);
  db.prepare(
    `INSERT INTO wallet_sync (wallet, newest_sig, oldest_sig, oldest_ts, complete, tx_count, synced_at) VALUES (?,?,?,?,?,?,?)
     ON CONFLICT(wallet) DO UPDATE SET newest_sig = excluded.newest_sig, oldest_ts = excluded.oldest_ts,
       complete = excluded.complete, tx_count = wallet_sync.tx_count + excluded.tx_count, synced_at = excluded.synced_at`,
  ).run(wallet, newest, st?.oldest_sig ?? null, oldestTs, complete, trades.length, now);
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
