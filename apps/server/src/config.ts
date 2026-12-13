// Settings from the environment. Keys never leave the server.
function need(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
}

export const config = {
  port: Number(process.env.PORT ?? 4500),
  host: process.env.HOST ?? '127.0.0.1',
  dbPath: process.env.DB_PATH ?? './data/mirra.db',
  // Comma-separated; when one key runs out of credits the next is used.
  heliusKeys: need('HELIUS_API_KEY').split(',').map((s) => s.trim()).filter(Boolean),
  alchemyKey: process.env.ALCHEMY_SOLANA_KEY ?? '',
  cgKey: need('COINGECKO_API_KEY'),
  cgBase: process.env.COINGECKO_BASE_URL ?? 'https://pro-api.coingecko.com/api/v3',
  origins: (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  // History window and paging caps per wallet sync.
  windowDays: 30,
  maxPages: 1, // first answer from one CoinGecko page (300 trades); backfill reads the rest
  // background pages per run for busy wallets, and the most trades read per wallet (bots stop there)
  backfillPages: 10,
  maxTrades: 6000,
  syncTtlMs: 120_000,
};
