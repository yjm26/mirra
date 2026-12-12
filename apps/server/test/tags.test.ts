import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Swap } from '../src/wallets/parse.ts';
import { buildPositions, type TokenInfo } from '../src/wallets/positions.ts';
import { analyzeWallet } from '../src/wallets/tags.ts';

const NOW = Date.UTC(2026, 11, 12);
const MIN = 60_000;
let n = 0;
const swap = (mint: string, side: 'buy' | 'sell', usd: number, amount: number, ts: number): Swap => ({ signature: `s${n++}`, ts, mint, side, amount, quote: 'SOL', quoteAmount: usd / 50, usd, venue: null });
const info = (mint: string, poolCreatedAt: number, supply = 1e9): TokenInfo => ({ mint, symbol: mint, name: mint, image: null, supply, priceUsd: 0.00001, liquidityUsd: 50_000, poolCreatedAt });

// k tokens, each bought `delayMin` after launch at `buyUsd`, sold after `holdMin` for `mult`× (or never sold).
function wallet(k: number, o: { delayMin: number; holdMin: number | null; mult: number; buyUsd?: number; amount?: number }) {
  const swaps: Swap[] = [];
  const tokens = new Map<string, TokenInfo>();
  for (let i = 0; i < k; i++) {
    const mint = `T${i}`;
    const launch = NOW - 20 * 86_400_000 + i * 3_600_000;
    tokens.set(mint, info(mint, launch));
    const buyAt = launch + o.delayMin * MIN;
    swaps.push(swap(mint, 'buy', o.buyUsd ?? 200, o.amount ?? 1e6, buyAt));
    if (o.holdMin !== null) swaps.push(swap(mint, 'sell', (o.buyUsd ?? 200) * o.mult, o.amount ?? 1e6, buyAt + o.holdMin * MIN));
  }
  const positions = buildPositions(swaps, tokens, NOW);
  return analyzeWallet(positions, swaps, 10_000, NOW, swaps.length);
}
const ids = (r: ReturnType<typeof analyzeWallet>) => r.tags.map((t) => t.id).sort();

test('buys right at launch and dumps in minutes: sniper + flipper', () => {
  assert.deepEqual(ids(wallet(10, { delayMin: 0.5, holdMin: 5, mult: 1.6 })), ['flipper', 'sniper']);
});

test('enters later, holds hours: day trader', () => {
  assert.deepEqual(ids(wallet(10, { delayMin: 600, holdMin: 300, mult: 1.2, amount: 1e4 })), ['daytrader']);
});

test('holds for weeks: diamond hands', () => {
  assert.deepEqual(ids(wallet(8, { delayMin: 600, holdMin: null, mult: 1, amount: 1e4 })), ['diamond']);
});

test('low entry market cap without speed: early buyer', () => {
  const r = wallet(8, { delayMin: 90, holdMin: 3_000, mult: 2, amount: 1e7 }); // entry MC $20K
  assert.ok(ids(r).includes('early'));
  assert.ok(ids(r).includes('swing'));
});

test('20 winning tokens with $25K+ profit: smart money', () => {
  assert.ok(ids(wallet(20, { delayMin: 600, holdMin: 120, mult: 1.8, buyUsd: 2_000, amount: 1e4 })).includes('smart'));
});

test('too few tokens: no style tags, no copy score', () => {
  const r = wallet(3, { delayMin: 0.5, holdMin: 5, mult: 2 });
  assert.deepEqual(ids(r), []);
  assert.equal(r.copyScore, null);
});

test('sniper copy score is lower than a patient winner', () => {
  const sniper = wallet(10, { delayMin: 0.5, holdMin: 3, mult: 1.6 }).copyScore!;
  const patient = wallet(10, { delayMin: 600, holdMin: 240, mult: 1.6, amount: 1e4 }).copyScore!;
  assert.ok(patient > sniper, `${patient} > ${sniper}`);
});
