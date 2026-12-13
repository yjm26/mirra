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

const HOST = 'https://mainnet.helius-rpc.com';
const PE = `${HOST}/v1/parsed-events`; // Parsed Events: 10 credits a request (legacy Enhanced API was 100)

// Several keys: a key out of credits ("max usage reached") rests for an hour and the next one is used.
const keys = config.heliusKeys;
const restUntil = new Map<string, number>();
const liveKey = () => keys.find((k) => (restUntil.get(k) ?? 0) < Date.now());
export const heliusOut = () => !liveKey();
const OUT = () => new Error('helius_out');

async function hjson<T>(url: (key: string) => string, init: RequestInit = {}): Promise<T> {
  for (let i = 0; ; i++) {
    const key = liveKey();
    if (!key) throw OUT();
    const u = url(key);
    countCall(u);
    const res = await fetch(u, { ...init, signal: AbortSignal.timeout(15_000) }).catch((e: Error) => e);
    if (res instanceof Error) {
      if (i >= 2) throw new Error(`helius network: ${res.message}`);
    } else {
      if (res.ok) return (await res.json()) as T;
      const text = await res.text().catch(() => '');
      if (res.status === 429 && /max usage/i.test(text)) {
        restUntil.set(key, Date.now() + 60 * 60_000);
        console.warn(`helius key ${keys.indexOf(key) + 1}/${keys.length} out of credits; ${liveKey() ? 'next key' : 'none left, using backups'}`);
        i--; // not a retry: go again with the next key
        continue;
      }
      if ((res.status !== 429 && res.status < 500) || i >= 3) throw new Error(`${res.status} ${new URL(u).pathname}: ${text.slice(0, 120)}`);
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
const parsedLane = lane(Number(process.env.HELIUS_GAP_MS ?? 550));
const rpcLane = lane(120);

// Parsed Events item -> the HeliusTx shape the callers read.
type PeTransfer = { fromUserAccount: string | null; toUserAccount: string | null };
type PeItem = {
  signature: string;
  parserStatus: 'OK' | 'ERROR';
  parsed?: {
    slot: number;
    blockTime: number;
    fee: number;
    feePayer: string;
    error: unknown;
    nativeTransfers?: (PeTransfer & { amount: number })[];
    tokenTransfers?: (PeTransfer & { mint: string; rawTokenAmount: number | string; decimals: number })[];
    summary?: { type?: string; parsedData?: { protocol?: string } } | null;
  };
};
function toTx(it: PeItem): HeliusTx | null {
  const p = it.parsed;
  if (it.parserStatus !== 'OK' || !p) return null;
  return {
    signature: it.signature,
    timestamp: p.blockTime,
    slot: p.slot,
    type: (p.summary?.type ?? 'unknown').toUpperCase(),
    source: (p.summary?.parsedData?.protocol ?? 'unknown').toUpperCase(),
    fee: p.fee,
    feePayer: p.feePayer,
    transactionError: p.error ?? null,
    nativeTransfers: (p.nativeTransfers ?? []).map((n) => ({ fromUserAccount: n.fromUserAccount ?? '', toUserAccount: n.toUserAccount ?? '', amount: n.amount })),
    tokenTransfers: (p.tokenTransfers ?? []).map((t) => ({
      fromUserAccount: t.fromUserAccount ?? '',
      toUserAccount: t.toUserAccount ?? '',
      mint: t.mint,
      tokenAmount: Number(t.rawTokenAmount) / 10 ** t.decimals,
    })),
    accountData: [],
  };
}
const post = (body: unknown) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// One page (up to 100) of an address's parsed history. `next` continues it; null when there is no more.
export function txPage(address: string, opts: { asc?: boolean; limit?: number; cursor?: string; priority?: 'high' | 'low' } = {}) {
  const body = { address, limit: Math.min(opts.limit ?? 100, 100), sortOrder: opts.asc ? 'asc' : 'desc', ...(opts.cursor ? { paginationToken: opts.cursor } : {}) };
  return parsedLane(async () => {
    const r = await hjson<{ data: PeItem[]; paginationToken?: string | null }>((k) => `${PE}/transaction-history?api-key=${k}`, post(body));
    return { txs: r.data.map(toTx).filter((t): t is HeliusTx => !!t), next: r.paginationToken ?? null };
  }, opts.priority);
}

export async function parseTxs(signatures: string[]) {
  const out: HeliusTx[] = [];
  for (let i = 0; i < signatures.length; i += 100) {
    const items = await parsedLane(() => hjson<PeItem[]>((k) => `${PE}/transactions?api-key=${k}`, post({ transactions: signatures.slice(i, i + 100) })));
    for (const it of items) {
      const tx = toTx(it);
      if (tx) out.push(tx);
    }
  }
  return out;
}

type RpcRes<T> = { result?: T; error?: { message: string } };
const rpcBody = (method: string, params: unknown) => post({ jsonrpc: '2.0', id: 1, method, params });
const PUBLIC_RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const ALCHEMY = config.alchemyKey ? `https://solana-mainnet.g.alchemy.com/v2/${config.alchemyKey}` : '';

// Backups for standard methods: Alchemy, then the public endpoint. Errors never carry the key-bearing URL.
async function backupRpc<T>(method: string, params: unknown): Promise<RpcRes<T>> {
  if (ALCHEMY) {
    try {
      const r = await getJson<RpcRes<T>>(ALCHEMY, rpcBody(method, params), 2);
      if (!r.error) return r;
    } catch {
      // fall through to the public endpoint
    }
  }
  return getJson<RpcRes<T>>(PUBLIC_RPC, rpcBody(method, params), 3);
}

// Standard Solana RPC: Helius first, then the backups when Helius is out or failing.
async function rpc<T>(method: string, params: unknown): Promise<T> {
  let r: RpcRes<T>;
  try {
    r = await rpcLane(() => hjson<RpcRes<T>>((k) => `${HOST}/?api-key=${k}`, rpcBody(method, params)));
  } catch {
    r = await backupRpc<T>(method, params);
  }
  if (r.error) throw new Error(`rpc ${method}: ${r.error.message}`);
  return r.result as T;
}

// Helius-only methods (DAS): no backup.
async function heliusRpc<T>(method: string, params: unknown): Promise<T> {
  const r = await rpcLane(() => hjson<RpcRes<T>>((k) => `${HOST}/?api-key=${k}`, rpcBody(method, params)));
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

// Seeker Genesis Token (one per Seeker phone): a Token-2022 mint whose group and metadata pointer
// are the SGT group, same rule as @solana-mobile/skr-genesis-token. Returns the lowest member number.
const SGT_GROUP = 'GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te';
export async function seekerMember(owner: string): Promise<number | null> {
  const t22 = TOKEN_PROGRAMS[1]!;
  type Acc = { value: { account: { data: { parsed: { info: { mint: string; tokenAmount: { amount: string } } } } } }[] };
  type Ext = { extension: string; state: { group?: string; metadataAddress?: string; memberNumber?: number } };
  type Mints = { value: ({ owner: string; data: { parsed?: { type: string; info: { extensions?: Ext[] } } } } | null)[] };
  const acc = await rpc<Acc>('getTokenAccountsByOwner', [owner, { programId: t22 }, { encoding: 'jsonParsed' }]);
  const mints = [...new Set(acc.value.map((a) => a.account.data.parsed.info).filter((i) => i.tokenAmount.amount !== '0').map((i) => i.mint))].slice(0, 300);
  let best: number | null = null;
  for (let i = 0; i < mints.length; i += 100) {
    const r = await rpc<Mints>('getMultipleAccounts', [mints.slice(i, i + 100), { encoding: 'jsonParsed' }]);
    for (const m of r.value) {
      if (m?.owner !== t22 || m.data.parsed?.type !== 'mint') continue;
      const ext = m.data.parsed.info.extensions ?? [];
      const member = ext.find((e) => e.extension === 'tokenGroupMember')?.state;
      const pointer = ext.find((e) => e.extension === 'metadataPointer')?.state;
      if (member?.group === SGT_GROUP && pointer?.metadataAddress === SGT_GROUP && member.memberNumber != null) best = Math.min(best ?? Infinity, member.memberNumber);
    }
  }
  return best;
}

// Standard method, so it falls back to Alchemy / public when Helius is out.
export const signatures = (address: string, before?: string) =>
  rpc<{ signature: string; blockTime: number | null; err: unknown }[]>('getSignaturesForAddress', [address, { limit: 1000, ...(before ? { before } : {}) }]);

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
