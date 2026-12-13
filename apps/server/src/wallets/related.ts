import type { Db } from '../db/db.ts';
import { txPage } from '../sources/helius.ts';
import { label } from './labels.ts';
import { SOL } from './parse.ts';
import { syncState } from './sync.ts';

export type RelatedWallet = { address: string; label: string | null; relation: 'funder' | 'same_funder' | 'sends_to' | 'receives_from' | 'both'; solIn: number; solOut: number; transfers: number; lastAt: number };

const siblingsCache = new Map<string, { at: number; list: { address: string; sol: number; at: number }[] }>();

type Flow = { address: string; solIn: number; solOut: number; transfers: number; lastAt: number };
const flowsCache = new Map<string, { at: number; list: Flow[] }>();

// SOL sent to or received from other wallets in the last 100 transactions; swaps are skipped so pools and tip accounts stay out.
async function recentFlows(wallet: string): Promise<Flow[]> {
  const hit = flowsCache.get(wallet);
  if (hit && Date.now() - hit.at < 30 * 60_000) return hit.list;
  const { txs } = await txPage(wallet, { limit: 100 });
  const m = new Map<string, Flow>();
  for (const tx of txs) {
    if (tx.type !== 'TRANSFER') continue;
    for (const n of tx.nativeTransfers) {
      const out = n.fromUserAccount === wallet;
      const other = out ? n.toUserAccount : n.fromUserAccount;
      if (!other || other === wallet || (!out && n.toUserAccount !== wallet)) continue;
      const f = m.get(other) ?? { address: other, solIn: 0, solOut: 0, transfers: 0, lastAt: 0 };
      if (out) f.solOut += n.amount / 1e9;
      else f.solIn += n.amount / 1e9;
      f.transfers++;
      f.lastAt = Math.max(f.lastAt, tx.timestamp * 1000);
      m.set(other, f);
    }
  }
  const list = [...m.values()].filter((f) => f.solIn + f.solOut >= 0.05 || f.transfers >= 3).sort((a, b) => b.solIn + b.solOut - (a.solIn + a.solOut)).slice(0, 12);
  flowsCache.set(wallet, { at: Date.now(), list });
  return list;
}

// Other wallets this one funds from, shares a funder with, or moves money with.
export async function relatedWallets(db: Db, wallet: string) {
  const st = syncState(db, wallet);
  const funder = st?.funder ?? null;

  const rows = db
    .prepare(
      `SELECT counterparty AS address,
        SUM(CASE WHEN direction='in' AND mint=? THEN amount ELSE 0 END) AS solIn,
        SUM(CASE WHEN direction='out' AND mint=? THEN amount ELSE 0 END) AS solOut,
        COUNT(*) AS transfers, MAX(ts) AS lastAt
       FROM transfers WHERE wallet = ? GROUP BY counterparty HAVING solIn + solOut >= 0.05 OR transfers >= 3 ORDER BY solIn + solOut DESC, transfers DESC LIMIT 12`,
    )
    .all(SOL, SOL, wallet) as { address: string; solIn: number; solOut: number; transfers: number; lastAt: number }[];

  // No stored transfers (trades come from CoinGecko now): read the latest plain SOL transfers instead.
  const flows = rows.length ? rows : await recentFlows(wallet).catch(() => []);
  const counterparties: RelatedWallet[] = flows.map((r) => ({
    ...r,
    label: label(r.address),
    relation: r.solIn > 0 && r.solOut > 0 ? 'both' : r.solOut > 0 ? 'sends_to' : 'receives_from',
  }));

  // Same funder: other wallets the funder sent SOL to (skipped for exchanges, they fund everyone).
  let sameFunder: { address: string; sol: number; at: number }[] = [];
  if (funder && !label(funder)) {
    const hit = siblingsCache.get(funder);
    if (hit && Date.now() - hit.at < 3_600_000) sameFunder = hit.list;
    else {
      try {
        const { txs } = await txPage(funder, { limit: 100 });
        const m = new Map<string, { address: string; sol: number; at: number }>();
        for (const tx of txs)
          for (const n of tx.nativeTransfers)
            if (n.fromUserAccount === funder && n.toUserAccount !== wallet && n.toUserAccount !== funder && n.amount >= 1e7) {
              const e = m.get(n.toUserAccount) ?? { address: n.toUserAccount, sol: 0, at: 0 };
              e.sol += n.amount / 1e9;
              e.at = Math.max(e.at, tx.timestamp * 1000);
              m.set(n.toUserAccount, e);
            }
        sameFunder = [...m.values()].sort((a, b) => b.sol - a.sol).slice(0, 10);
        siblingsCache.set(funder, { at: Date.now(), list: sameFunder });
      } catch (e) {
        console.warn('same-funder lookup failed', (e as Error).message);
      }
    }
  }

  return {
    funder: funder ? { address: funder, label: label(funder), sol: st?.funder_amount ?? null, firstSeen: st?.first_seen ?? null } : null,
    sameFunder,
    counterparties,
  };
}
