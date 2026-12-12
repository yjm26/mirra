import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildMessages } from '../src/alerts/messages.ts';

const W = 'AjcE11111111111111111111111111111111114oZM';
const s = (usd: number, side: 'buy' | 'sell' = 'buy', mint = 'M1') => ({ wallet: W, mint, side, usd, amount: usd * 1000, ts: 1 });
const devs = [
  { token: 'ExponentPushToken[a]', minUsd: 100 },
  { token: 'ExponentPushToken[b]', minUsd: 1000 },
];
const sym = () => 'BEAT';
const mc = () => 1_400_000;

test('one trade over both minimums goes to both phones', () => {
  const m = buildMessages([s(1500)], devs, sym, mc);
  assert.equal(m.length, 2);
  assert.equal(m[0]!.title, 'AjcE…4oZM bought BEAT');
  assert.equal(m[0]!.body, '$1.5K at $1.4M MC');
});
test('a small trade only reaches the phone with a low minimum', () => assert.deepEqual(buildMessages([s(500)], devs, sym, mc).map((x) => x.to), ['ExponentPushToken[a]']));
test('back-to-back buys merge into one message', () => {
  const m = buildMessages([s(400), s(700)], devs, sym, mc);
  assert.equal(m.length, 2);
  assert.equal(m[0]!.body, '$1.1K in 2 trades at $1.4M MC');
});
test('a buy and a sell stay apart', () => assert.equal(buildMessages([s(500), s(500, 'sell')], [devs[0]!], sym, mc).length, 2));
