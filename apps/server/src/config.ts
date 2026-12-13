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
  heliusKey: need('HELIUS_API_KEY'),
  cgKey: need('COINGECKO_API_KEY'),
  cgBase: process.env.COINGECKO_BASE_URL ?? 'https://pro-api.coingecko.com/api/v3',
  origins: (process.env.ALLOWED_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  // History window and paging caps per wallet sync.
  windowDays: 30,
  maxPages: 3, // CoinGecko pages of 300 trades; first answer fast, backfill reads the rest
  // background pages for busy wallets, after the first answer
  backfillPages: 10,
  syncTtlMs: 120_000,
};
