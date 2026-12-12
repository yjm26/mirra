import type { PnlRow, TokenRef, Trade } from './schemas';

type Lot = { amount: number; costUsd: number };

// FIFO realized PnL per token; unrealized uses the current price per token address.
export function computePnl(trades: Trade[], currentPriceUsd: Record<string, number>): PnlRow[] {
  const byToken = new Map<string, { token: TokenRef; lots: Lot[]; row: PnlRow }>();
  const sorted = [...trades].sort((a, b) => a.timestamp - b.timestamp);

  for (const t of sorted) {
    let entry = byToken.get(t.token.address);
    if (!entry) {
      entry = {
        token: t.token,
        lots: [],
        row: { token: t.token, boughtUsd: 0, soldUsd: 0, realizedUsd: 0, unrealizedUsd: 0, trades: 0 },
      };
      byToken.set(t.token.address, entry);
    }
    entry.row.trades += 1;

    if (t.side === 'buy') {
      entry.lots.push({ amount: t.amount, costUsd: t.valueUsd });
      entry.row.boughtUsd += t.valueUsd;
      continue;
    }

    entry.row.soldUsd += t.valueUsd;
    let left = t.amount;
    let cost = 0;
    while (left > 0 && entry.lots.length) {
      const lot = entry.lots[0]!;
      const take = Math.min(left, lot.amount);
      const unitCost = lot.costUsd / lot.amount;
      cost += take * unitCost;
      lot.amount -= take;
      lot.costUsd -= take * unitCost;
      left -= take;
      if (lot.amount <= 1e-12) entry.lots.shift();
    }
    // Tokens sold without a known buy are treated as zero cost basis.
    entry.row.realizedUsd += t.valueUsd - cost;
  }

  return [...byToken.values()].map(({ token, lots, row }) => {
    const price = currentPriceUsd[token.address] ?? 0;
    const held = lots.reduce((s, l) => s + l.amount, 0);
    const cost = lots.reduce((s, l) => s + l.costUsd, 0);
    return { ...row, unrealizedUsd: held * price - cost };
  });
}

export function totalPnl(rows: PnlRow[]) {
  return rows.reduce(
    (s, r) => ({ realizedUsd: s.realizedUsd + r.realizedUsd, unrealizedUsd: s.unrealizedUsd + r.unrealizedUsd }),
    { realizedUsd: 0, unrealizedUsd: 0 },
  );
}
