import { flags } from '../admin/flags.ts';
import { HttpError } from '../http/router.ts';
import { getJson } from '../sources/fetch.ts';
import { mintDecimals, rawTokenBalance } from '../sources/helius.ts';
import { token } from './market.ts';

// Swaps through Jupiter Swap V2: /order builds the transaction for the user's wallet,
// the wallet signs it on the phone, /execute lands it. Mirra never holds funds.
const JUP = process.env.JUPITER_BASE_URL ?? 'https://api.jup.ag/swap/v2';
const WSOL = 'So11111111111111111111111111111111111111112';
const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const headers = (): Record<string, string> => ({ 'content-type': 'application/json', ...(process.env.JUPITER_API_KEY ? { 'x-api-key': process.env.JUPITER_API_KEY } : {}) });

// Mirra fee: Jupiter's referral fee (50–255 bps) taken inside the swap; Jupiter keeps 20% of it.
const REFERRAL = process.env.JUPITER_REFERRAL_ACCOUNT ?? '';
export function mirraFeeBps() {
  const bps = Math.round(Number(process.env.MIRRA_FEE_BPS ?? 50));
  return ADDRESS.test(REFERRAL) && bps >= 50 ? Math.min(255, bps) : 0;
}

type Order = { transaction: string | null; requestId: string; inAmount: string; outAmount: string; priceImpact?: number; feeBps?: number; feeMint?: string; errorCode?: number; errorMessage?: string };

export async function swapOrder(body: unknown) {
  const b = (body ?? {}) as { side?: unknown; mint?: unknown; taker?: unknown; usd?: unknown; qty?: unknown; all?: unknown; slippageBps?: unknown };
  if (b.side !== 'buy' && b.side !== 'sell') throw new HttpError(400, 'bad_side', 'Side must be buy or sell');
  if (typeof b.mint !== 'string' || !ADDRESS.test(b.mint) || b.mint === WSOL) throw new HttpError(400, 'bad_mint', 'Not a token mint');
  if (typeof b.taker !== 'string' || !ADDRESS.test(b.taker)) throw new HttpError(400, 'bad_taker', 'Not a wallet address');
  if (flags.tradingPaused) throw new HttpError(503, 'trading_paused', 'Trading is paused for now. Try again soon.');
  if (b.side === 'buy' && flags.blocked.has(b.mint)) throw new HttpError(403, 'token_blocked', 'Mirra blocked this token.');
  const slippage = typeof b.slippageBps === 'number' && b.slippageBps > 0 && b.slippageBps <= 5000 ? Math.round(b.slippageBps) : null;

  let amount: bigint;
  let decimalsOut = 9;
  if (b.side === 'buy') {
    if (typeof b.usd !== 'number' || !(b.usd > 0) || b.usd > 100_000) throw new HttpError(400, 'bad_amount', 'Amount must be over $0');
    const sol = await token(WSOL);
    if (!sol.priceUsd) throw new HttpError(503, 'no_price', 'SOL price unavailable');
    amount = BigInt(Math.floor((b.usd / sol.priceUsd) * 1e9));
    decimalsOut = await mintDecimals(b.mint).catch(() => 6);
  } else {
    const held = await rawTokenBalance(b.taker, b.mint);
    if (held.raw === 0n) throw new HttpError(400, 'nothing_held', 'You hold none of this token');
    if (b.all === true) amount = held.raw;
    else {
      if (typeof b.qty !== 'number' || !(b.qty > 0)) throw new HttpError(400, 'bad_amount', 'Amount must be over 0');
      amount = BigInt(Math.floor(b.qty * 10 ** held.decimals));
      if (amount > held.raw) amount = held.raw;
    }
  }
  if (amount <= 0n) throw new HttpError(400, 'bad_amount', 'Amount too small');

  const q = new URLSearchParams({
    inputMint: b.side === 'buy' ? WSOL : b.mint,
    outputMint: b.side === 'buy' ? b.mint : WSOL,
    amount: amount.toString(),
    taker: b.taker,
    ...(slippage ? { slippageBps: String(slippage) } : {}),
  });
  const fee = mirraFeeBps();
  let withFee = fee > 0;
  const order = () => {
    const p = new URLSearchParams(q);
    if (withFee) {
      p.set('referralAccount', REFERRAL);
      p.set('referralFee', String(fee));
    }
    return getJson<Order>(`${JUP}/order?${p}`, { headers: headers() }, 2);
  };
  // A broken fee setup must never block a trade: Jupiter refuses an unknown referral account, so retry without it.
  const o = await order()
    .catch((e: Error) => {
      if (!withFee || !/referral/i.test(e.message)) throw e;
      console.warn('mirra fee skipped:', e.message.slice(0, 160));
      withFee = false;
      return order();
    })
    .catch((e: Error) => {
      throw new HttpError(502, 'route_failed', `No route: ${e.message.slice(0, 120)}`);
    });
  if (!o.transaction) throw new HttpError(422, 'no_route', o.errorMessage ?? 'No route for this trade');
  // Jupiter charges its own fee instead when the fee mint has no referral token account.
  const charged = withFee && o.feeBps === fee ? fee : 0;
  if (withFee && !charged) console.warn(`mirra fee not charged: Jupiter fee ${o.feeBps ?? '?'} bps in ${o.feeMint ?? '?'} (no referral token account for it?)`);
  const outRaw = Number(o.outAmount);
  const out = b.side === 'buy' ? outRaw / 10 ** decimalsOut : outRaw / 1e9;
  const solUsd = b.side === 'sell' ? ((await token(WSOL).catch(() => null))?.priceUsd ?? null) : null;
  placed.set(o.requestId, { at: Date.now(), wallet: b.taker, side: b.side, mint: b.mint, usd: b.side === 'buy' ? (b.usd as number) : solUsd ? out * solUsd : null, feeBps: charged });
  return {
    transaction: o.transaction,
    requestId: o.requestId,
    out,
    priceImpactPct: typeof o.priceImpact === 'number' ? o.priceImpact : null,
    feeBps: typeof o.feeBps === 'number' ? o.feeBps : null,
    mirraFeeBps: charged,
  };
}

// Orders waiting for /execute, so a landed trade can be logged for the admin page.
export type Placed = { at: number; wallet: string; side: 'buy' | 'sell'; mint: string; usd: number | null; feeBps: number };
const placed = new Map<string, Placed>();
setInterval(() => {
  for (const [id, p] of placed) if (Date.now() - p.at > 10 * 60_000) placed.delete(id);
}, 60_000).unref();
export function takePlaced(requestId: unknown) {
  if (typeof requestId !== 'string') return null;
  const p = placed.get(requestId) ?? null;
  placed.delete(requestId);
  return p;
}

export async function swapExecute(body: unknown) {
  const b = (body ?? {}) as { signedTransaction?: unknown; requestId?: unknown };
  if (typeof b.signedTransaction !== 'string' || b.signedTransaction.length > 4000) throw new HttpError(400, 'bad_tx', 'Missing signed transaction');
  if (typeof b.requestId !== 'string' || b.requestId.length > 200) throw new HttpError(400, 'bad_request_id', 'Missing request id');
  const r = await getJson<{ status: string; signature?: string; code?: number; error?: string }>(
    `${JUP}/execute`,
    { method: 'POST', headers: headers(), body: JSON.stringify({ signedTransaction: b.signedTransaction, requestId: b.requestId }) },
    1,
  ).catch((e: Error) => {
    throw new HttpError(502, 'execute_failed', e.message.slice(0, 160));
  });
  return { ok: r.status === 'Success', signature: r.signature ?? null, error: r.status === 'Success' ? null : (r.error ?? `Failed (${r.code ?? '?'})`) };
}
