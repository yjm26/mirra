import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scoreWallet, type Stat, type Trade } from '../src/market/periodScore.ts';

const SOL = 'So11111111111111111111111111111111111111112';
const W = 'AjcE11111111111111111111111111111111114oZM';
const tr = (kind: 'buy' | 'sell', mint: string, qty: number, price: number, anomalous = false): Trade => ({
  attributes: {
    kind,
    from_token_address: kind === 'buy' ? SOL : mint,
    to_token_address: kind === 'buy' ? mint : SOL,
    from_token_amount: String(kind === 'buy' ? 1 : qty),
    to_token_amount: String(kind === 'buy' ? qty : 1),
    price_from_in_usd: String(kind === 'buy' ? 100 : price),
    price_to_in_usd: String(kind === 'buy' ? price : 100),
    volume_in_usd: String(qty * price),
    is_anomalous: anomalous,
  },
});
const basis = new Map<string, Stat>([['A', { address: 'A', symbol: 'AAA', name: 'A', average_buy_price_usd: '1' }]]);

test('a sell is valued against the all-time average buy', () => {
  const r = scoreWallet(W, [tr('sell', 'A', 100, 3)], basis);
  assert.equal(r.pnlUsd, 200);
  assert.equal(r.best?.symbol, 'AAA');
  assert.equal(r.best?.pnlUsd, 200);
  assert.equal(r.winRate, 1);
});
test('without a known average, buys in the window are the cost', () => {
  const r = scoreWallet(W, [tr('buy', 'B', 100, 2), tr('sell', 'B', 50, 1)], new Map());
  assert.equal(r.pnlUsd, -50);
  assert.equal(r.winRate, 0);
});
test('buys alone add no PnL, and anomalous trades are skipped', () => {
  const r = scoreWallet(W, [tr('buy', 'A', 100, 5), tr('sell', 'A', 100, 50, true)], basis);
  assert.equal(r.pnlUsd, 0);
  assert.equal(r.trades, 1);
});
