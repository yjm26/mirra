import { config } from '../config.ts';
import { countCall, getJson } from './fetch.ts';

// Helius parsed history + RPC. Shapes trimmed to the fields we read.
export type HeliusTx = {
  signature: string;
  timestamp: number;
  slot?: number;
  type: string;
  source: string;
  fee: number;
  feePayer: string;
  transactionError: unknown;
  nativeTransfers: { fromUserAccount: string; toUserAccount: string; amount: number }[];
  tokenTransfers: { fromUserAccount: string; toUserAccount: string; mint: string; tokenAmount: number }[];
  accountData: { account: string; nativeBalanceChange: number; tokenBalanceChanges: { userAccount: string; mint: string; rawTokenAmount: { tokenAmount: string; decimals: number } }[] }[];
};

const API = 'https://api.helius.xyz/v0';

// Out of plan credits ("max usage reached"): stop calling Helius for a while and fail at once.
let outUntil = 0;
export const heliusOut = () => !config.heliusKey || Date.now() < outUntil;
const OUT = () => new Error('helius_out');

async function hjson<T>(url: string, init: RequestInit = {}): Promise<T> {
  for (let i = 0; ; i++) {
    if (heliusOut()) throw OUT();
    countCall(url);
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) }).catch((e: Error) => e);
    if (res instanceof Error) {
      if (i >= 2) throw res;
    } else {
      if (res.ok) return (await res.json()) as T;
      const text = await res.text().catch(() => '');
      if (res.status === 429 && /max usage/i.test(text)) {
        outUntil = Date.now() + 10 * 60_000;
        console.warn('helius credits used up; using CoinGecko and public RPC for 10 min');
        throw OUT();
      }
      if ((res.status !== 429 && res.status < 500) || i >= 3) throw new Error(`${res.status} ${new URL(url).pathname}: ${text.slice(0, 120)}`);
    }
    await new Promise((r) => setTimeout(r, 500 * 2 ** i));
  }
}

// Helius allows only a few parsed-history calls a second, so calls go through a paced queue.
// Screen requests jump ahead of background backfill; RPC calls have their own, faster lane.
type Job = () => void;
function lane(gapMs: number) {
  const high: Job[] = [];
  const low: Job[] = [];
  let busy = false;
  const next = () => {
    const job = high.shift() ?? low.shift();
    if (!job) return void (busy = false);
    busy = true;
    job();
  };
  return <T>(fn: () => Promise<T>, priority: 'high' | 'low' = 'high') =>
    new Promise<T>((resolve, reject) => {
      if (heliusOut()) return reject(OUT());
      (priority === 'high' ? high : low).push(() =>
        (heliusOut() ? Promise.reject(OUT()) : fn())
          .then(resolve, reject)
          .finally(() => setTimeout(next, heliusOut() ? 0 : gapMs)),
      );
      if (!busy) next();
    });
}
const parsedLane = lane(Number(process.env.HELIUS_GAP_MS ?? 450));
const rpcLane = lane(120);

const RPC = () => `https://mainnet.helius-rpc.com/?api-key=${config.heliusKey}`;
const PUBLIC_RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';

export function txPage(address: string, opts: { before?: string; until?: string; after?: string; asc?: boolean; limit?: number; priority?: 'high' | 'low' } = {}) {
  const q = new URLSearchParams({ 'api-key': config.heliusKey, limit: String(opts.limit ?? 100) });
  if (opts.before) q.set('before', opts.before);
  if (opts.until) q.set('until', opts.until);
  if (opts.asc) q.set('sort-order', 'asc');
  if (opts.after) q.set('after-signature', opts.after);
  return parsedLane(() => hjson<HeliusTx[]>(`${API}/addresses/${address}/transactions?${q}`), opts.priority);
}

export function parseTxs(signatures: string[]) {
  return parsedLane(() =>
    hjson<HeliusTx[]>(`${API}/transactions?api-key=${config.heliusKey}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ transactions: signatures }) }),
  );
}

type RpcRes<T> = { result?: T; error?: { message: string } };
const rpcBody = (method: string, params: unknown) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
});

// Standard Solana RPC: Helius first, the public endpoint when Helius is out.
async function rpc<T>(method: string, params: unknown): Promise<T> {
  let r: RpcRes<T>;
  try {
    r = await rpcLane(() => hjson<RpcRes<T>>(RPC(), rpcBody(method, params)));
  } catch (e) {
    if ((e as Error).message !== 'helius_out') throw e;
    r = await getJson<RpcRes<T>>(PUBLIC_RPC, rpcBody(method, params), 3);
  }
  if (r.error) throw new Error(`rpc ${method}: ${r.error.message}`);
  return r.result as T;
}

// Helius-only methods (DAS): no public fallback.
async function heliusRpc<T>(method: string, params: unknown): Promise<T> {
  const r = await rpcLane(() => hjson<RpcRes<T>>(RPC(), rpcBody(method, params)));
  if (r.error) throw new Error(`rpc ${method}: ${r.error.message}`);
  return r.result as T;
}

const TOKEN_PROGRAMS = ['TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'];

// Every token a wallet holds, with standard RPC (both token programs) plus its SOL.
export async function tokenAccounts(owner: string) {
  type Acc = { value: { account: { data: { parsed: { info: { mint: string; tokenAmount: { amount: string; decimals: number; uiAmount: number | null } } } } } }[] };
  const [sol, ...lists] = await Promise.all([rpc<{ value: number }>('getBalance', [owner]), ...TOKEN_PROGRAMS.map((programId) => rpc<Acc>('getTokenAccountsByOwner', [owner, { programId }, { encoding: 'jsonParsed' }]))]);
  const by = new Map<string, { amount: number; raw: number; decimals: number }>();
  for (const l of lists)
    for (const a of l.value) {
      const i = a.account.data.parsed.info;
      const cur = by.get(i.mint) ?? { amount: 0, raw: 0, decimals: i.tokenAmount.decimals };
      cur.amount += i.tokenAmount.uiAmount ?? 0;
      cur.raw += Number(i.tokenAmount.amount);
      by.set(i.mint, cur);
    }
  return { sol: sol.value / 1e9, tokens: [...by].filter(([, v]) => v.raw > 0).map(([mint, v]) => ({ mint, ...v })) };
}

export const signatures = (address: string, before?: string) =>
  heliusRpc<{ signature: string; blockTime: number | null; err: unknown }[]>('getSignaturesForAddress', [address, { limit: 1000, ...(before ? { before } : {}) }]);

export type Asset = {
  id: string;
  content?: { metadata?: { symbol?: string; name?: string }; links?: { image?: string } };
  token_info?: { symbol?: string; balance?: number; decimals?: number; supply?: number; price_info?: { price_per_token?: number; total_price?: number } };
};

export const assetsByOwner = (owner: string) =>
  heliusRpc<{ items: Asset[]; nativeBalance?: { lamports: number; price_per_sol?: number; total_price?: number } }>('getAssetsByOwner', {
    ownerAddress: owner,
    page: 1,
    limit: 1000,
    displayOptions: { showFungible: true, showNativeBalance: true, showZeroBalance: false },
  });

// SOL and one token's balance for a wallet, for the buy/sell sheet.
export async function balances(owner: string, mint: string) {
  type Acc = { value: { account: { data: { parsed: { info: { tokenAmount: { uiAmount: number | null } } } } } }[] };
  const [sol, acc] = await Promise.all([
    rpc<{ value: number }>('getBalance', [owner]),
    rpc<Acc>('getTokenAccountsByOwner', [owner, { mint }, { encoding: 'jsonParsed' }]),
  ]);
  const qty = acc.value.reduce((a, x) => a + (x.account.data.parsed.info.tokenAmount.uiAmount ?? 0), 0);
  return { sol: sol.value / 1e9, qty };
}

// Raw token balance and decimals, for building an exact sell amount.
export async function rawTokenBalance(owner: string, mint: string) {
  type Acc = { value: { account: { data: { parsed: { info: { tokenAmount: { amount: string; decimals: number } } } } } }[] };
  const acc = await rpc<Acc>('getTokenAccountsByOwner', [owner, { mint }, { encoding: 'jsonParsed' }]);
  let raw = 0n;
  let decimals = 0;
  for (const x of acc.value) {
    raw += BigInt(x.account.data.parsed.info.tokenAmount.amount);
    decimals = x.account.data.parsed.info.tokenAmount.decimals;
  }
  return { raw, decimals };
}

export const mintDecimals = async (mint: string) => (await rpc<{ value: { decimals: number } }>('getTokenSupply', [mint])).value.decimals;
