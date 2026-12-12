import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { HeliusTx } from '../src/sources/helius.ts';
import { parseTx, SOL, USDC } from '../src/wallets/parse.ts';

const W = 'Wa11et1111111111111111111111111111111111111';
const MEME = 'MemeMint11111111111111111111111111111111111';
const tx = (p: Partial<HeliusTx>): HeliusTx => ({ signature: 'sig', timestamp: 1_700_000_000, type: 'UNKNOWN', source: 'PUMP_FUN', fee: 5000, feePayer: W, transactionError: null, nativeTransfers: [], tokenTransfers: [], accountData: [], ...p });
const bal = (mint: string, raw: string, decimals = 6) => ({ userAccount: W, mint, rawTokenAmount: { tokenAmount: raw, decimals } });

test('SOL out + token in is a buy, fee excluded', () => {
  const r = parseTx(tx({ accountData: [{ account: W, nativeBalanceChange: -2_000_005_000, tokenBalanceChanges: [] }, { account: 'ata', nativeBalanceChange: 0, tokenBalanceChanges: [bal(MEME, '1000000000')] }] }), W, 50);
  assert.equal(r.swaps.length, 1);
  assert.equal(r.swaps[0]!.side, 'buy');
  assert.equal(r.swaps[0]!.amount, 1000);
  assert.ok(Math.abs(r.swaps[0]!.usd - 100) < 1e-6);
  assert.equal(r.swaps[0]!.venue, 'Pump.fun');
});

test('token out + USDC in is a sell priced in USD', () => {
  const r = parseTx(tx({ source: 'SYSTEM_PROGRAM', accountData: [{ account: W, nativeBalanceChange: -5000, tokenBalanceChanges: [bal(MEME, '-500000000'), bal(USDC, '42000000')] }] }), W, 50);
  assert.equal(r.swaps[0]!.side, 'sell');
  assert.equal(r.swaps[0]!.quote, 'USD');
  assert.equal(r.swaps[0]!.usd, 42);
  assert.equal(r.swaps[0]!.venue, null);
});

test('wrapped SOL counts as SOL', () => {
  const r = parseTx(tx({ accountData: [{ account: 'x', nativeBalanceChange: 0, tokenBalanceChanges: [bal(SOL, '-1500000000', 9), bal(MEME, '7000000')] }] }), W, 100);
  assert.equal(r.swaps[0]!.side, 'buy');
  assert.ok(Math.abs(r.swaps[0]!.usd - 150) < 0.01);
});

test('fee-only tx for another wallet is nothing', () => {
  const r = parseTx(tx({ accountData: [{ account: W, nativeBalanceChange: -397_510, tokenBalanceChanges: [] }] }), W, 50);
  assert.deepEqual(r, { swaps: [], transfers: [] });
});

test('plain SOL send is a transfer', () => {
  const r = parseTx(tx({ nativeTransfers: [{ fromUserAccount: W, toUserAccount: 'Friend', amount: 3e9 }], accountData: [{ account: W, nativeBalanceChange: -3_000_005_000, tokenBalanceChanges: [] }] }), W, 50);
  assert.equal(r.swaps.length, 0);
  assert.deepEqual(r.transfers.map((t) => [t.direction, t.counterparty, t.amount]), [['out', 'Friend', 3]]);
});

test('failed tx is ignored', () => {
  assert.deepEqual(parseTx(tx({ transactionError: { err: 1 } }), W, 50), { swaps: [], transfers: [] });
});
