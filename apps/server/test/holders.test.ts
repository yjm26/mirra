import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tagHolder } from '../src/market/holderTags.ts';
import type { Launch } from '../src/market/launch.ts';

const L: Launch = {
  at: 1_000_000,
  slot: 100,
  creator: 'DEV',
  scannedUntil: 1_180_000,
  trades: 50,
  buyers: {
    BUNDLE: { at: 1_000_000, slot: 100, how: 'buy' },
    SNIPE: { at: 1_030_000, slot: 175, how: 'buy' },
    LATE: { at: 1_170_000, slot: 500, how: 'buy' },
    GIFT: { at: 1_010_000, slot: 120, how: 'from_dev' },
  },
};
const h = (address: string, percentage = 0.5, avgBuyUsd: number | null = null) => ({ rank: 1, address, label: null, percentage, valueUsd: 1000, realizedPnlUsd: null, unrealizedPnlUsd: null, avgBuyUsd });
const ids = (x: { tags: { id: string }[] }) => x.tags.map((t) => t.id);

test('creator is dev', () => assert.deepEqual(ids(tagHolder(h('DEV'), L, null, null)), ['dev']));
test('same block as launch is insider', () => assert.deepEqual(ids(tagHolder(h('BUNDLE'), L, null, null)), ['insider']));
test('tokens from the creator is insider', () => assert.deepEqual(ids(tagHolder(h('GIFT'), L, null, null)), ['insider']));
test('buy within 2 minutes is sniper', () => assert.deepEqual(ids(tagHolder(h('SNIPE'), L, null, null)), ['sniper']));
test('buy after 2 minutes is not sniper', () => assert.deepEqual(ids(tagHolder(h('LATE'), L, null, null)), []));
test('low entry MC is early, big share is whale', () => {
  // entry 0.0001 * 1e9 supply = $100K MC vs $2M today = 5%
  assert.deepEqual(ids(tagHolder(h('X', 3, 0.0001), null, 1e9, 2_000_000)), ['early', 'whale']);
});
test('no launch data means no launch tags', () => assert.deepEqual(ids(tagHolder(h('SNIPE'), null, null, null)), []));
test('pool address is a pool, not a whale', () => assert.deepEqual(ids(tagHolder(h('POOL', 4), null, null, null, ['POOL'])), ['pool']));
