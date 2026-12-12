import { config } from '../config.ts';
import { getJson } from './fetch.ts';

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
      (priority === 'high' ? high : low).push(() =>
        fn()
          .then(resolve, reject)
          .finally(() => setTimeout(next, gapMs)),
      );
      if (!busy) next();
    });
}
const parsedLane = lane(Number(process.env.HELIUS_GAP_MS ?? 450));
const rpcLane = lane(120);

const RPC = () => `https://mainnet.helius-rpc.com/?api-key=${config.heliusKey}`;

export function txPage(address: string, opts: { before?: string; until?: string; after?: string; asc?: boolean; limit?: number; priority?: 'high' | 'low' } = {}) {
  const q = new URLSearchParams({ 'api-key': config.heliusKey, limit: String(opts.limit ?? 100) });
  if (opts.before) q.set('before', opts.before);
  if (opts.until) q.set('until', opts.until);
  if (opts.asc) q.set('sort-order', 'asc');
  if (opts.after) q.set('after-signature', opts.after);
  return parsedLane(() => getJson<HeliusTx[]>(`${API}/addresses/${address}/transactions?${q}`, {}, 5), opts.priority);
}

export function parseTxs(signatures: string[]) {
  return parsedLane(() =>
    getJson<HeliusTx[]>(`${API}/transactions?api-key=${config.heliusKey}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ transactions: signatures }) }, 5),
  );
}

async function rpc<T>(method: string, params: unknown): Promise<T> {
  const r = await rpcLane(() => getJson<{ result?: T; error?: { message: string } }>(RPC(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  }, 5));
  if (r.error) throw new Error(`rpc ${method}: ${r.error.message}`);
  return r.result as T;
}

export const signatures = (address: string, before?: string) =>
  rpc<{ signature: string; blockTime: number | null; err: unknown }[]>('getSignaturesForAddress', [address, { limit: 1000, ...(before ? { before } : {}) }]);

export type Asset = {
  id: string;
  content?: { metadata?: { symbol?: string; name?: string }; links?: { image?: string } };
  token_info?: { symbol?: string; balance?: number; decimals?: number; supply?: number; price_info?: { price_per_token?: number; total_price?: number } };
};

export const assetsByOwner = (owner: string) =>
  rpc<{ items: Asset[]; nativeBalance?: { lamports: number; price_per_sol?: number; total_price?: number } }>('getAssetsByOwner', {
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
