import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CgTokenPnl } from '../src/sources/coingecko.ts';
import { allTimeStats, avgBuyUsd } from '../src/wallets/cgstats.ts';
import { USDC } from '../src/wallets/parse.ts';
import type { RangeStats } from '../src/wallets/stats.ts';

const row = (p: Partial<CgTokenPnl>): CgTokenPnl => ({ address: 'Mint', realized_pnl_usd: '0', unrealized_pnl_usd: null, average_buy_price_usd: '1', average_sell_price_usd: '1', total_buy_count: 1, total_sell_count: 1, total_buy_usd: '100', total_sell_usd: '100', ...p });
const window = { avgEntryMcUsd: 50_000 } as RangeStats;

test('stablecoin rows are left out of all-time PnL', () => {
  const s = allTimeStats([row({ address: USDC, realized_pnl_usd: '28000' }), row({ address: 'A', realized_pnl_usd: '50' })], window);
  assert.equal(s.realizedUsd, 50);
  assert.equal(s.tokens, 1);
});

test('win rate, ROI and buckets come from sold tokens', () => {
  const s = allTimeStats(
    [
      row({ address: 'A', realized_pnl_usd: '300', average_buy_price_usd: '1', average_sell_price_usd: '4', total_buy_usd: '100' }),
      row({ address: 'B', realized_pnl_usd: '-60', average_buy_price_usd: '1', average_sell_price_usd: '0.4', total_buy_usd: '100' }),
      row({ address: 'C', realized_pnl_usd: null, unrealized_pnl_usd: '-20', total_sell_count: 0, average_sell_price_usd: null }),
    ],
    window,
  );
  assert.equal(s.realizedUsd, 240);
  assert.equal(s.unrealizedUsd, -20);
  assert.equal(s.winRate, 0.5);
  assert.equal(s.roi, 240 / 200);
  assert.deepEqual(s.dist, [0, 1, 0, 0, 1]);
  assert.equal(s.trades, 5);
  assert.equal(s.avgEntryMcUsd, 50_000);
  assert.deepEqual(s.series, []);
});

test('average buy price only when positive', () => {
  assert.equal(avgBuyUsd(row({ average_buy_price_usd: '0.002' })), 0.002);
  assert.equal(avgBuyUsd(row({ average_buy_price_usd: null })), null);
  assert.equal(avgBuyUsd(undefined), null);
});

test('tokens never bought are left out (their sale has no cost)', () => {
  const s = allTimeStats([row({ address: 'Sent', realized_pnl_usd: '32000', total_buy_count: 0, total_buy_usd: '0', average_buy_price_usd: '0' }), row({ address: 'A', realized_pnl_usd: '-10' })], window);
  assert.equal(s.realizedUsd, -10);
  assert.equal(s.tokens, 1);
});
