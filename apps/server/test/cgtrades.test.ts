import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CgTrade } from '../src/sources/coingecko.ts';
import { SOL, USDC } from '../src/wallets/parse.ts';
import { tradeSwaps } from '../src/wallets/cgswaps.ts';

const MEME = 'MemeMint11111111111111111111111111111111111';
const OTHER = 'OtherMint1111111111111111111111111111111111';
const trade = (p: Partial<CgTrade['attributes']>): CgTrade => ({
  attributes: {
    tx_hash: 'sig',
    block_timestamp: '2026-12-12T17:20:06Z',
    kind: 'buy',
    pool_dex: 'pump-fun',
    from_token_address: SOL,
    to_token_address: MEME,
    from_token_amount: '2',
    to_token_amount: '1000',
    volume_in_usd: '120',
    ...p,
  },
});

test('SOL in, token out of the pool is a buy priced in SOL', () => {
  const [s, ...rest] = tradeSwaps(trade({}));
  assert.equal(rest.length, 0);
  assert.deepEqual(s, { signature: 'sig', ts: Date.parse('2026-12-12T17:20:06Z'), mint: MEME, side: 'buy', amount: 1000, quote: 'SOL', quoteAmount: 2, usd: 120, venue: 'pump-fun' });
});

test('token for USDC is a sell priced in USD', () => {
  const [s] = tradeSwaps(trade({ kind: 'sell', from_token_address: MEME, to_token_address: USDC, from_token_amount: '500', to_token_amount: '60', volume_in_usd: '60' }));
  assert.equal(s?.side, 'sell');
  assert.equal(s?.mint, MEME);
  assert.equal(s?.quote, 'USD');
  assert.equal(s?.quoteAmount, 60);
});

test('token for token gives a sell of one and a buy of the other', () => {
  const r = tradeSwaps(trade({ from_token_address: OTHER, from_token_amount: '7' }));
  assert.deepEqual(r.map((s) => [s.side, s.mint, s.quoteAmount]), [['buy', MEME, 120], ['sell', OTHER, 120]]);
});

test('SOL for USDC and anomalous trades are skipped', () => {
  assert.equal(tradeSwaps(trade({ to_token_address: USDC })).length, 0);
  assert.equal(tradeSwaps(trade({ is_anomalous: true })).length, 0);
});
