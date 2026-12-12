import { txPage } from '../sources/helius.ts';
import { cached } from './market.ts';

// Reads a token's first trades, oldest first, to see who got in at launch.
export const LAUNCH = {
  windowSecs: 125, // how far past launch we read
  maxPages: 50, // 100 trades a page; busy launches stop early and say how far they got
};

export type FirstIn = { at: number; slot: number | null; how: 'buy' | 'from_dev' };
export type Launch = { at: number; slot: number | null; creator: string | null; buyers: Record<string, FirstIn>; scannedUntil: number; trades: number };

export function launch(mint: string): Promise<Launch | null> {
  return cached(`launch:${mint}`, 24 * 3600_000, async () => {
    let after: string | undefined;
    let first: { at: number; slot: number | null; creator: string } | null = null;
    const buyers: Record<string, FirstIn> = {};
    let last = 0;
    let trades = 0;
    for (let page = 0; page < LAUNCH.maxPages; page++) {
      const txs = await txPage(mint, { asc: true, after, limit: 100, priority: 'low' });
      if (!txs.length) break;
      for (const tx of txs) {
        if (tx.transactionError) continue;
        if (!first) first = { at: tx.timestamp, slot: tx.slot ?? null, creator: tx.feePayer };
        if (tx.timestamp - first.at > LAUNCH.windowSecs) break;
        trades++;
        last = tx.timestamp;
        for (const t of tx.tokenTransfers) {
          if (t.mint !== mint || !t.toUserAccount || buyers[t.toUserAccount]) continue;
          // A buy: the wallet paying the fee received the tokens. From dev: the creator sent them.
          const how = tx.feePayer === t.toUserAccount ? 'buy' : t.fromUserAccount === first.creator && tx.feePayer === first.creator ? 'from_dev' : null;
          if (how) buyers[t.toUserAccount] = { at: tx.timestamp, slot: tx.slot ?? null, how };
        }
      }
      if (!first || txs.at(-1)!.timestamp - first.at > LAUNCH.windowSecs || txs.length < 100) break;
      after = txs.at(-1)!.signature;
    }
    if (!first) return null;
    return { at: first.at * 1000, slot: first.slot, creator: first.creator, buyers, scannedUntil: last * 1000, trades };
  });
}
