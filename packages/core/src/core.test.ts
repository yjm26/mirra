import { describe, expect, it } from 'vitest';
import { computePnl, evaluateSafety, type Trade } from './index';

const token = { address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', symbol: 'BONK', name: 'Bonk', imageUrl: null };
const wallet = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const trade = (side: Trade['side'], amount: number, priceUsd: number, timestamp: number): Trade => ({
  signature: `${side}-${timestamp}`, wallet, side, token, amount, priceUsd, valueUsd: amount * priceUsd, timestamp,
});

describe('evaluateSafety', () => {
  const ok = { mintAuthority: false, freezeAuthority: false, top10HolderPct: 20, liquidityUsd: 500_000, poolAgeHours: 200, gtScore: 70 };
  it('is safe when nothing is flagged', () => expect(evaluateSafety(ok).level).toBe('safe'));
  it('is danger when mint authority is live', () => expect(evaluateSafety({ ...ok, mintAuthority: true }).level).toBe('danger'));
  it('is caution for a young pool', () => expect(evaluateSafety({ ...ok, poolAgeHours: 3 }).level).toBe('caution'));
  it('is danger when the creator holds a lot', () => expect(evaluateSafety({ ...ok, devHoldingPct: 25 }).level).toBe('danger'));
  it('is caution when snipers hold a share', () => expect(evaluateSafety({ ...ok, launchCrowdPct: 20 }).level).toBe('caution'));
  it('is caution on heavy selling', () => expect(evaluateSafety({ ...ok, sellerRatioH1: 2 }).reasons[0]).toContain('sellers'));
  it('ignores missing extras', () => expect(evaluateSafety({ ...ok, devHoldingPct: null, launchCrowdPct: null }).level).toBe('safe'));
});

describe('computePnl', () => {
  it('uses FIFO for realized PnL and current price for the rest', () => {
    const rows = computePnl(
      [trade('buy', 100, 1, 1), trade('buy', 100, 2, 2), trade('sell', 150, 3, 3)],
      { [token.address]: 4 },
    );
    const r = rows[0]!;
    expect(r.realizedUsd).toBeCloseTo(450 - (100 + 50 * 2));
    expect(r.unrealizedUsd).toBeCloseTo(50 * 4 - 50 * 2);
  });
});
