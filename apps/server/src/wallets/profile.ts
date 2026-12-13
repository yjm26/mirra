import { config } from '../config.ts';
import type { Db } from '../db/db.ts';
import { cached } from '../market/market.ts';
import { walletPnl } from '../sources/coingecko.ts';
import { allTimeStats, avgBuyUsd, tokenRows } from './cgstats.ts';
import { assetsByOwner, heliusOut, seekerMember, tokenAccounts } from '../sources/helius.ts';
import { SOL, type Swap } from './parse.ts';
import { buildPositions, usableValue } from './positions.ts';
import { rangeStats } from './stats.ts';
import { analyzeWallet } from './tags.ts';
import { getTokens } from './tokens.ts';
import { syncFresh, syncOrigin, syncState } from './sync.ts';

type SwapRow = { signature: string; ts: number; mint: string; side: 'buy' | 'sell'; amount: number; quote: 'SOL' | 'USD'; quote_amount: number; usd: number; venue: string | null };

export const loadSwaps = (db: Db, wallet: string, since: number): Swap[] =>
  (db.prepare('SELECT * FROM swaps WHERE wallet = ? AND ts >= ? ORDER BY ts ASC').all(wallet, since) as SwapRow[]).map((r) => ({
    signature: r.signature,
    ts: r.ts,
    mint: r.mint,
    side: r.side,
    amount: r.amount,
    quote: r.quote,
    quoteAmount: r.quote_amount,
    usd: r.usd,
    venue: r.venue,
  }));

const tokenOut = (mint: string, t: { symbol: string | null; name: string | null; image: string | null } | undefined) => ({ address: mint, symbol: t?.symbol ?? mint.slice(0, 4), name: t?.name ?? 'Unknown token', imageUrl: t?.image ?? null });

type Held = { mint: string; amount: number; valueUsd: number | null; supplyRaw: number | null; balanceRaw: number; symbol: string | null };

// What the wallet holds now: Helius DAS when it has credits, else token accounts from standard RPC
// (priced with CoinGecko below).
async function holdingsOf(wallet: string): Promise<{ sol: number | null; solUsd: number | null; items: Held[] }> {
  try {
    if (!heliusOut()) {
      const r = await assetsByOwner(wallet);
      const sol = (r.nativeBalance?.lamports ?? 0) / 1e9;
      const items = r.items
        .filter((a) => (a.token_info?.balance ?? 0) > 0)
        .map((a) => ({ mint: a.id, amount: (a.token_info!.balance ?? 0) / 10 ** (a.token_info!.decimals ?? 0), valueUsd: a.token_info!.price_info?.total_price ?? null, supplyRaw: a.token_info!.supply ?? null, balanceRaw: a.token_info!.balance ?? 0, symbol: a.token_info!.symbol ?? a.content?.metadata?.symbol ?? null }));
      return { sol, solUsd: r.nativeBalance?.total_price ?? null, items };
    }
  } catch (e) {
    if ((e as Error).message !== 'helius_out') console.warn('holdings (helius) failed', (e as Error).message);
  }
  try {
    const r = await tokenAccounts(wallet);
    return { sol: r.sol, solUsd: null, items: r.tokens.map((t) => ({ mint: t.mint, amount: t.amount, valueUsd: null, supplyRaw: null, balanceRaw: t.raw, symbol: null })) };
  } catch (e) {
    console.warn('holdings failed', (e as Error).message);
    throw e;
  }
}

// Held for 30 s (stale copy served while it refreshes), so a polling profile doesn't re-read the chain.
const holdingsCached = (wallet: string) => cached(`holdings:${wallet}`, 30_000, () => holdingsOf(wallet)).catch(() => ({ sol: null, solUsd: null, items: [] as Held[] }));

// Everything the profile screen shows, computed from the synced history.
export async function walletProfile(db: Db, wallet: string, now = Date.now()) {
  // Origin (who funded it) is slow and optional: it fills in on a later visit.
  syncOrigin(db, wallet).catch((e: Error) => e.message !== 'helius_out' && console.warn('origin failed', e.message));
  const [, held, cgPnl, seeker] = await Promise.all([
    syncFresh(db, wallet),
    holdingsCached(wallet),
    cached(`cgpnl:${wallet}`, 60_000, () => walletPnl(wallet)).catch((e: Error) => (console.warn('wallet pnl failed', e.message), null)),
    cached(`seeker:${wallet}`, 6 * 3_600_000, () => seekerMember(wallet)).catch(() => null),
  ]);
  const cgByMint = new Map((cgPnl?.rows ?? []).map((r) => [r.address, r]));
  const st = syncState(db, wallet);
  const swaps = loadSwaps(db, wallet, now - 30 * 86_400_000);
  // Helius prices only the bigger tokens; CoinGecko fills in memecoins (first 60 held).
  const tokens = await getTokens(db, [SOL, ...swaps.map((s) => s.mint), ...held.items.slice(0, 60).map((h) => h.mint)]);
  const solUsd = held.solUsd ?? (held.sol !== null && tokens.get(SOL)?.priceUsd ? held.sol * tokens.get(SOL)!.priceUsd! : null);
  const priced = held.items
    .map((h) => ({ ...h, valueUsd: tokens.has(h.mint) ? usableValue(tokens.get(h.mint), h.amount) : (h.valueUsd ?? 0) }))
    .filter((h) => h.valueUsd >= 1)
    .sort((a, b) => b.valueUsd - a.valueUsd);
  const positions = buildPositions(swaps, tokens, now);
  const byMint = new Map(positions.map((p) => [p.mint, p]));
  const portfolioUsd = (solUsd ?? 0) + priced.reduce((a, h) => a + h.valueUsd, 0);
  const { tags: traded, copyScore, medHoldMins } = analyzeWallet(positions, swaps, portfolioUsd, now, st?.tx_count ?? 0);
  const tags = seeker !== null ? [{ id: 'seeker' as const, label: 'Seeker', reason: `Owns a Seeker phone · Genesis Token #${seeker}` }, ...traded] : traded;

  const d30 = rangeStats(positions, swaps, 30, now);
  const ours = rangeStats(positions, swaps, (now - (st?.oldest_ts ?? now - 30 * 86_400_000)) / 86_400_000 + 1, now);
  // All time from CoinGecko when its list is whole (one page) and knows at least our 30 days' tokens;
  // else our own history if it goes past 30 days; else none (the app hides the tab).
  const cgWhole = cgPnl && cgPnl.totalTokens <= cgPnl.rows.length && tokenRows(cgPnl.rows).length >= d30.tokens;
  const all = cgWhole ? allTimeStats(cgPnl.rows, ours) : st?.oldest_ts && st.oldest_ts < now - 31 * 86_400_000 ? ours : null;
  const stats = { '24h': rangeStats(positions, swaps, 1, now), '7d': rangeStats(positions, swaps, 7, now), '30d': d30, all };

  const topTokens = positions
    .filter((p) => !p.partial && (p.sells > 0 || p.unrealizedUsd))
    .sort((a, b) => Math.abs(b.realizedUsd) - Math.abs(a.realizedUsd))
    .slice(0, 10)
    .map((p) => ({ token: tokenOut(p.mint, tokens.get(p.mint)), pnlUsd: p.realizedUsd, roi: p.roi, unrealizedUsd: p.unrealizedUsd, open: !p.closed }));

  return {
    address: wallet,
    firstSeen: st?.first_seen ?? null,
    // capped: a bot-level wallet; we stop reading older trades at the cap.
    coverage: { from: st?.oldest_ts ?? null, complete: !!st?.complete, capped: !st?.complete && (st?.tx_count ?? 0) >= config.maxTrades, transactions: st?.tx_count ?? 0, syncedAt: st?.synced_at ?? null },
    sol: held.sol,
    solUsd,
    portfolioUsd,
    seeker,
    tags,
    copyScore,
    avgHoldMins: medHoldMins,
    stats,
    topTokens,
    holdings: priced.slice(0, 15).map((h) => {
      const t = tokens.get(h.mint);
      // Cost of what is still held (average cost), from the swaps we have; null when bought before our history.
      const p = byMint.get(h.mint);
      const known = p && p.buys > 0 && p.qty > 0 && !p.partial;
      // Bought before our history: CoinGecko's all-time average buy price fills in.
      const avg = known ? null : avgBuyUsd(cgByMint.get(h.mint));
      const costUsd = known ? p.costLeft * Math.min(1, h.amount / p.qty) : avg !== null ? avg * h.amount : null;
      const supply = t?.supply ?? null;
      return {
        token: tokenOut(h.mint, t ?? { symbol: h.symbol, name: null, image: null }),
        amount: h.amount,
        valueUsd: h.valueUsd,
        supplyPct: h.supplyRaw ? h.balanceRaw / h.supplyRaw : supply ? h.amount / supply : null,
        costUsd,
        pnlUsd: costUsd !== null ? h.valueUsd - costUsd : null,
        avgEntryMcUsd: supply ? (known ? (p.costLeft / p.qty) * supply : avg !== null ? avg * supply : null) : null,
        mcUsd: supply && t?.priceUsd ? supply * t.priceUsd : null,
      };
    }),
  };
}

// Newest swaps first, with market cap at the time and how much of supply the wallet held after.
// Trades, newest first, each with the wallet's position in that token right now.
export async function walletFeed(db: Db, wallet: string, limit = 50, now = Date.now(), sync = true) {
  if (sync) await syncFresh(db, wallet);
  const swaps = loadSwaps(db, wallet, now - 30 * 86_400_000);
  const tokens = await getTokens(db, [...new Set(swaps.slice(-limit).map((s) => s.mint))]);
  const pos = new Map(buildPositions(swaps.filter((s) => tokens.has(s.mint)), tokens, now).map((p) => [p.mint, p]));
  const qty = new Map<string, number>();
  const rows = swaps.map((s) => {
    const q = Math.max(0, (qty.get(s.mint) ?? 0) + (s.side === 'buy' ? s.amount : -s.amount));
    qty.set(s.mint, q);
    const t = tokens.get(s.mint);
    const p = pos.get(s.mint);
    return {
      id: s.signature + s.mint,
      wallet,
      signature: s.signature,
      side: s.side,
      token: tokenOut(s.mint, t),
      amount: s.amount,
      quote: s.quote,
      quoteAmount: s.quoteAmount,
      totalUsd: s.usd,
      mcUsd: t?.supply && s.amount ? (s.usd / s.amount) * t.supply : null,
      holdPct: q <= 0 ? null : t?.supply ? q / t.supply : null,
      venue: s.venue,
      at: s.ts,
      position: p ? { valueUsd: p.closed ? 0 : usableValue(t, p.qty), pnlUsd: p.realizedUsd + p.unrealizedUsd, open: !p.closed } : null,
    };
  });
  return rows.slice(-limit).reverse();
}

// One feed across many wallets. Wallets with saved history answer now; the rest sync in the background.
export async function multiFeed(db: Db, wallets: string[], limit = 60) {
  const lists = await Promise.all(
    wallets.map(async (w) => {
      if (!syncState(db, w)?.newest_sig) {
        syncFresh(db, w).catch((e: Error) => console.warn('feed sync failed', w.slice(0, 6), e.message));
        return [];
      }
      syncFresh(db, w).catch(() => {});
      return walletFeed(db, w, 15, Date.now(), false).catch(() => []);
    }),
  );
  return lists
    .flat()
    .sort((a, b) => b.at - a.at)
    .slice(0, limit);
}

// One wallet on one token: the position now and every trade, newest first.
export async function walletToken(db: Db, wallet: string, mint: string, now = Date.now()) {
  await syncFresh(db, wallet);
  const swaps = loadSwaps(db, wallet, now - 30 * 86_400_000).filter((s) => s.mint === mint);
  const tokens = await getTokens(db, [mint]);
  const t = tokens.get(mint);
  const p = buildPositions(swaps, tokens, now)[0];
  const buys = swaps.filter((s) => s.side === 'buy');
  const boughtQty = buys.reduce((a, s) => a + s.amount, 0);
  const boughtUsd = buys.reduce((a, s) => a + s.usd, 0);
  return {
    token: tokenOut(mint, t),
    priceUsd: t?.priceUsd ?? null,
    position: p
      ? {
          qty: p.qty,
          valueUsd: p.closed ? 0 : usableValue(t, p.qty),
          investedUsd: boughtUsd,
          avgEntryUsd: boughtQty ? boughtUsd / boughtQty : null,
          realizedUsd: p.realizedUsd,
          unrealizedUsd: p.unrealizedUsd,
          pnlUsd: p.realizedUsd + p.unrealizedUsd,
          roi: boughtUsd ? (p.realizedUsd + p.unrealizedUsd) / boughtUsd : null,
          open: !p.closed,
        }
      : null,
    trades: swaps
      .map((s) => ({ id: s.signature, side: s.side, usd: s.usd, amount: s.amount, at: s.ts, mcUsd: t?.supply && s.amount ? (s.usd / s.amount) * t.supply : null }))
      .reverse(),
  };
}

// Tracked wallets confluence on a single token: reads local synced swaps in one query so Token pages stay instant.
export async function tokenConfluence(db: Db, mint: string, wallets: string[], now = Date.now()) {
  const uniq = [...new Set(wallets)].slice(0, 25);
  if (!uniq.length) {
    return { holders: [], holdingCount: 0, exitedCount: 0, avgEntryUsd: null as number | null, totalBuyUsd: 0, currentPriceUsd: null as number | null };
  }
  const since = now - 30 * 86_400_000;
  const placeholders = uniq.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT * FROM swaps WHERE mint = ? AND wallet IN (${placeholders}) AND ts >= ? ORDER BY ts ASC`)
    .all(mint, ...uniq, since) as (SwapRow & { wallet: string })[];

  const byWallet = new Map<string, Swap[]>();
  for (const r of rows) {
    const arr = byWallet.get(r.wallet) ?? [];
    arr.push({
      signature: r.signature,
      ts: r.ts,
      mint: r.mint,
      side: r.side,
      amount: r.amount,
      quote: r.quote,
      quoteAmount: r.quote_amount,
      usd: r.usd,
      venue: r.venue,
    });
    byWallet.set(r.wallet, arr);
  }

  const tokens = byWallet.size ? await getTokens(db, [mint]) : new Map();
  const t = tokens.get(mint);
  const priceUsd = t?.priceUsd ?? null;

  const holders = [...byWallet.entries()].map(([wallet, swaps]) => {
    const p = buildPositions(swaps, tokens, now)[0];
    const buys = swaps.filter((s) => s.side === 'buy');
    const sells = swaps.filter((s) => s.side === 'sell');
    const boughtQty = buys.reduce((a, s) => a + s.amount, 0);
    const boughtUsd = buys.reduce((a, s) => a + s.usd, 0);
    const avgEntryUsd = boughtQty > 0 ? boughtUsd / boughtQty : null;
    const pnlUsd = p ? p.realizedUsd + p.unrealizedUsd : 0;
    const roi = boughtUsd > 0 ? pnlUsd / boughtUsd : avgEntryUsd && priceUsd ? priceUsd / avgEntryUsd - 1 : null;
    const holding = p ? !p.closed : buys.length > sells.length;
    const lastAt = swaps[swaps.length - 1]?.ts ?? 0;
    return {
      wallet,
      status: (holding ? 'holding' : 'exited') as 'holding' | 'exited',
      buys: buys.length,
      sells: sells.length,
      totalBuyUsd: boughtUsd,
      avgEntryUsd,
      pnlUsd,
      roi,
      lastAt,
    };
  });

  holders.sort((a, b) => (a.status === b.status ? b.totalBuyUsd - a.totalBuyUsd : a.status === 'holding' ? -1 : 1));
  const holding = holders.filter((h) => h.status === 'holding');
  const weighted = (holding.length ? holding : holders).filter((h) => h.avgEntryUsd !== null && h.totalBuyUsd > 0);
  const weightSum = weighted.reduce((a, h) => a + h.totalBuyUsd, 0);
  const avgEntryUsd = weightSum > 0 ? weighted.reduce((a, h) => a + h.avgEntryUsd! * h.totalBuyUsd, 0) / weightSum : null;
  const totalBuyUsd = holders.reduce((a, h) => a + h.totalBuyUsd, 0);

  return {
    holders,
    holdingCount: holding.length,
    exitedCount: holders.length - holding.length,
    avgEntryUsd,
    totalBuyUsd,
    currentPriceUsd: priceUsd,
  };
}
