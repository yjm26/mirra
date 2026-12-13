import { balances } from './sources/helius.ts';
const WSOL = 'So11111111111111111111111111111111111111112';
import { config } from './config.ts';
import { openDb } from './db/db.ts';
import { createRouter, HttpError } from './http/router.ts';
import { leaderboard, topTrades } from './market/leaderboard.ts';
import { activeTraders, newPools, peekCache, resolve, screenPools, search, seedCache, token, tokenDumps, tokenSocials, topTraders, trending } from './market/market.ts';
import { chart, type Tf } from './market/chart.ts';
import { taggedHolders } from './market/holders.ts';
import { safety } from './market/safety.ts';
import { periodBoard } from './market/periodPnl.ts';
import { richTrending } from './trend/trending.ts';
import { narratives, stocks } from './market/markets.ts';
import { registerDevice, startWatcher } from './alerts/push.ts';
import { mirraFeeBps, swapExecute, swapOrder, takePlaced } from './market/swap.ts';
import { adminLogin, adminNonce, adminPage, adminScript, adminStats, hello, recordTrade, requireAdmin, setFlags } from './admin/admin.ts';
import { loadFlags } from './admin/flags.ts';
import { multiFeed, tokenConfluence, walletFeed, walletProfile, walletToken } from './wallets/profile.ts';
import { relatedWallets } from './wallets/related.ts';
import { syncFresh, syncOrigin } from './wallets/sync.ts';

const db = openDb(config.dbPath);
loadFlags(db);
const { get, post, server } = createRouter(config.origins);

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const address = (a: string | undefined) => {
  if (!a || !ADDRESS.test(a)) throw new HttpError(400, 'bad_address', 'Not a Solana address');
  return a;
};

get('/health', async () => ({ ok: true, at: Date.now() }));
// What the app shows before a trade: the Mirra fee in bps (0 until the referral account is set).
get('/config', async () => ({ feeBps: mirraFeeBps() }));
get('/wallets/:address', async ({ params }) => walletProfile(db, address(params.address)));
get('/wallets/:address/feed', async ({ params, query }) => walletFeed(db, address(params.address), Math.min(Number(query.get('limit') ?? 50), 100)));
get('/wallets/:address/related', async ({ params }) => {
  const a = address(params.address);
  const settled = await Promise.allSettled([syncFresh(db, a), syncOrigin(db, a)]);
  for (const r of settled) if (r.status === 'rejected') console.warn('related sync', a.slice(0, 8), (r.reason as Error)?.message ?? r.reason);
  return relatedWallets(db, a);
});

get('/tokens/trending', async () => trending());
get('/tokens/new', async () => newPools());
get('/tokens/screen', async ({ query }) => {
  const liq = Number(query.get('minLiq') ?? 0);
  const age = Number(query.get('minAge') ?? 0);
  return screenPools({ minLiqUsd: liq > 0 ? liq : null, minAgeHours: age > 0 ? age : null });
});
get('/tokens/trending/rich', async ({ query }) => {
  const d = query.get('d') ?? '24h';
  if (d !== '5m' && d !== '1h' && d !== '6h' && d !== '24h') throw new HttpError(400, 'bad_duration', 'd is 5m, 1h, 6h or 24h');
  return richTrending(db, d);
});
get('/tokens/search', async ({ query }) => search(query.get('q') ?? ''));
get('/resolve/:address', async ({ params }) => resolve(address(params.address)));
get('/tokens/:address', async ({ params }) => token(address(params.address)));
get('/tokens/:address/socials', async ({ params }) => tokenSocials(address(params.address)));
get('/tokens/:address/dumps', async ({ params }) => tokenDumps(address(params.address)));
get('/tokens/:address/holders', async ({ params }) => taggedHolders(address(params.address)));
get('/tokens/:address/confluence', async ({ params, query }) => {
  const wallets = (query.get('wallets') ?? '').split(',').filter((a) => ADDRESS.test(a));
  return tokenConfluence(db, address(params.address), wallets);
});
get('/tokens/:address/safety', async ({ params }) => safety(address(params.address)));
get('/tokens/:address/chart', async ({ params, query }) => {
  const tf = query.get('tf') ?? '4h';
  if (tf !== 'live' && tf !== '1h' && tf !== '4h' && tf !== 'all') throw new HttpError(400, 'bad_tf', 'tf is live, 1h, 4h or all');
  return chart(address(params.address), tf as Tf);
});
get('/wallets/:address/balance', async ({ params, query }) => {
  const [b, sol] = await Promise.all([balances(address(params.address), address(query.get('mint') ?? '')), token(WSOL).catch(() => null)]);
  return { ...b, solUsd: sol?.priceUsd ?? null };
});
get('/wallets/:address/tokens/:mint', async ({ params }) => walletToken(db, address(params.address), address(params.mint)));
get('/tokens/:address/traders', async ({ params }) => topTraders(address(params.address)));
get('/leaderboard', async () => leaderboard());
get('/leaderboard/:period', async ({ params }) => {
  const p = params.period;
  if (p !== '24h' && p !== '7d' && p !== '30d') throw new HttpError(400, 'bad_period', 'period is 24h, 7d or 30d');
  return periodBoard(p);
});
// Feed across wallets: ?wallets=a,b,c (followed) plus wallets trading trending tokens right now when ?top=1.
get('/feed', async ({ query }) => {
  const given = (query.get('wallets') ?? '').split(',').filter((a) => ADDRESS.test(a));
  const top = query.get('top') === '1' ? await activeTraders() : [];
  return multiFeed(db, [...new Set([...given, ...top])].slice(0, 30));
});
get('/top-trades', async () => topTrades());
get('/markets/stocks', async () => stocks());
get('/markets/narratives', async () => narratives());
// The coin list behind stock mints is big: load it once at start.
void stocks().catch((e: Error) => console.warn('stocks warm', e.message));
// Leaderboards take 10-20 s cold (CoinGecko trades per wallet). The last ones are saved every 5 min and
// served at boot if under 6 h old; else all three build at boot, one after another.
const BOARDS = ['board:24h', 'board:7d', 'board:30d'];
for (const r of db.prepare(`SELECT key, at, json FROM snapshots WHERE key IN (${BOARDS.map(() => '?').join(',')})`).all(...BOARDS) as { key: string; at: number; json: string }[]) {
  if (Date.now() - r.at < 6 * 3_600_000) seedCache(r.key, JSON.parse(r.json));
}
const saveBoards = () => {
  for (const key of BOARDS) {
    void peekCache(key).then((v) => v !== undefined && db.prepare('INSERT OR REPLACE INTO snapshots (key, at, json) VALUES (?,?,?)').run(key, Date.now(), JSON.stringify(v)));
  }
};
setInterval(saveBoards, 5 * 60_000).unref();
void (async () => {
  for (const p of ['24h', '7d', '30d'] as const) await periodBoard(p).catch((e: Error) => console.warn('board warm', p, e.message));
  await topTrades().catch((e: Error) => console.warn('top trades warm', e.message));
  saveBoards();
})();
// Phone registers its Expo push token with the wallets it follows.
post('/devices', async ({ body }) => registerDevice(db, body));
// Buy and sell: Jupiter builds the transaction, the phone's wallet signs, Jupiter lands it.
post('/swap/order', async ({ body }) => swapOrder(body));
post('/swap/execute', async ({ body }) => {
  const requestId = (body as { requestId?: unknown } | null)?.requestId;
  const r = await swapExecute(body);
  const p = takePlaced(requestId);
  if (p && typeof requestId === 'string') recordTrade(db, requestId, p, r);
  return r;
});
// App ping on open and on wallet connect: counts installs, active days and connected wallets.
post('/hello', async ({ body }) => hello(db, body));
// Admin page: admin wallets (ADMIN_WALLETS) sign a message, then read stats and flip switches.
get('/admin', async () => adminPage());
get('/admin/page.js', async () => adminScript());
post('/admin/nonce', async ({ body }) => adminNonce(body));
post('/admin/login', async ({ body }) => adminLogin(body));
get('/admin/stats', async ({ req }) => (requireAdmin(req), adminStats(db)));
post('/admin/flags', async ({ req, body }) => setFlags(db, requireAdmin(req), body));
startWatcher(db);

server.listen(config.port, config.host, () => console.log(`mirra api on http://${config.host}:${config.port}`));
