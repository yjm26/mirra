import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

// One SQLite file: raw wallet events, token info cache, sync state.
export function openDb(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS swaps (
      wallet TEXT NOT NULL, signature TEXT NOT NULL, ts INTEGER NOT NULL, mint TEXT NOT NULL,
      side TEXT NOT NULL, amount REAL NOT NULL, quote TEXT NOT NULL, quote_amount REAL NOT NULL, usd REAL NOT NULL, venue TEXT,
      PRIMARY KEY (wallet, signature, mint)
    );
    CREATE INDEX IF NOT EXISTS swaps_wallet_ts ON swaps (wallet, ts DESC);
    CREATE TABLE IF NOT EXISTS transfers (
      wallet TEXT NOT NULL, signature TEXT NOT NULL, ts INTEGER NOT NULL, direction TEXT NOT NULL,
      counterparty TEXT NOT NULL, mint TEXT NOT NULL, amount REAL NOT NULL,
      PRIMARY KEY (wallet, signature, counterparty, mint, direction)
    );
    CREATE INDEX IF NOT EXISTS transfers_wallet ON transfers (wallet, ts DESC);
    CREATE TABLE IF NOT EXISTS wallet_sync (
      wallet TEXT PRIMARY KEY, newest_sig TEXT, oldest_sig TEXT, oldest_ts INTEGER, complete INTEGER NOT NULL DEFAULT 0,
      tx_count INTEGER NOT NULL DEFAULT 0, synced_at INTEGER NOT NULL,
      first_seen INTEGER, funder TEXT, funder_amount REAL, origin_checked_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS tokens (
      mint TEXT PRIMARY KEY, symbol TEXT, name TEXT, image TEXT, decimals INTEGER, supply REAL,
      price_usd REAL, pool_created_at INTEGER, updated_at INTEGER NOT NULL, liquidity_usd REAL
    );
    CREATE TABLE IF NOT EXISTS devices (token TEXT PRIMARY KEY, min_usd REAL NOT NULL, updated_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS device_follows (token TEXT NOT NULL, wallet TEXT NOT NULL, PRIMARY KEY (token, wallet));
    CREATE INDEX IF NOT EXISTS device_follows_wallet ON device_follows (wallet);
    CREATE TABLE IF NOT EXISTS wallet_age (wallet TEXT PRIMARY KEY, first_ts INTEGER, old INTEGER NOT NULL, checked_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS watch (wallet TEXT PRIMARY KEY, last_ts INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS snapshots (key TEXT PRIMARY KEY, at INTEGER NOT NULL, json TEXT NOT NULL);
    -- admin stats: app installs (random id), days they opened, wallets connected, trades made in Mirra
    CREATE TABLE IF NOT EXISTS installs (id TEXT PRIMARY KEY, wallet TEXT, platform TEXT, version TEXT, first_at INTEGER NOT NULL, last_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS install_days (id TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY (id, day));
    CREATE TABLE IF NOT EXISTS seen_wallets (wallet TEXT PRIMARY KEY, first_at INTEGER NOT NULL, last_at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS app_trades (id TEXT PRIMARY KEY, at INTEGER NOT NULL, wallet TEXT NOT NULL, side TEXT NOT NULL, mint TEXT NOT NULL, usd REAL, ok INTEGER NOT NULL, fee_bps INTEGER NOT NULL DEFAULT 0, error TEXT);
    CREATE INDEX IF NOT EXISTS app_trades_at ON app_trades (at DESC);
    CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  // older files: add columns that came later
  const cols = (db.prepare('PRAGMA table_info(wallet_sync)').all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes('oldest_sig')) db.exec('ALTER TABLE wallet_sync ADD COLUMN oldest_sig TEXT');
  const tcols = (db.prepare('PRAGMA table_info(tokens)').all() as { name: string }[]).map((c) => c.name);
  if (!tcols.includes('liquidity_usd')) db.exec('ALTER TABLE tokens ADD COLUMN liquidity_usd REAL');
  return db;
}

export type Db = ReturnType<typeof openDb>;
