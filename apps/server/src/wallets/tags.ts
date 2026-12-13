import type { Swap } from './parse.ts';
import { median, type Position } from './positions.ts';
import { decided } from './stats.ts';

export type Tag = { id: TagId; label: string; reason: string };
export type TagId = 'seeker' | 'bot' | 'sniper' | 'early' | 'flipper' | 'daytrader' | 'swing' | 'diamond' | 'smart' | 'whale' | 'volume';

// Tunable thresholds. Each tag is decided from the last 30 days of swaps.
export const RULES = {
  minTokens: 5, // fewer traded tokens than this: no style tags
  sniperSecs: 120, // bought within 2 min of the pool opening
  sniperShare: 0.25,
  sniperMcUsd: 8_000, // or entry below this market cap (fresh launch)
  sniperMcShare: 0.35,
  earlyMcUsd: 100_000, // median entry market cap
  flipperMins: 30,
  flipperClosedShare: 0.6,
  swingMins: [1_440, 20_160] as const, // 1–14 days
  diamondMins: 20_160, // 14 days
  diamondOpenShare: 0.6, // or this share still held after 7 days
  smartWinRate: 0.55,
  smartRealizedUsd: 25_000,
  smartMinTokens: 15,
  whaleBuyUsd: 5_000, // median buy size
  whalePortfolioUsd: 1_000_000,
  volumeSwaps: 300,
  volumeUsd: 500_000,
  botSwapsPerDay: 200,
  botBurstShare: 0.4, // share of swaps within 2 s of the previous one
  relayerTxs: 300, // this many transactions but no swaps of its own: signs for other wallets
};

const pct = (x: number) => `${Math.round(x * 100)}%`;
const usd = (x: number) => (x >= 1e6 ? `$${(x / 1e6).toFixed(1)}M` : x >= 1e3 ? `$${Math.round(x / 1e3)}K` : `$${Math.round(x)}`);
const dur = (m: number) => (m < 60 ? `${Math.round(m)}m` : m < 1_440 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1_440)}d`);

export function analyzeWallet(positions: Position[], swaps: Swap[], portfolioUsd: number, now = Date.now(), txCount = 0) {
  const tags: Tag[] = [];
  const entered = positions.filter((p) => p.firstBuyAt !== null);
  const done = decided(positions);
  const buys = swaps.filter((s) => s.side === 'buy');

  // Activity shape: bots trade nonstop and in bursts.
  const days = new Set(swaps.map((s) => Math.floor(s.ts / 86_400_000))).size || 1;
  const perDay = swaps.length / days;
  const sorted = [...swaps].sort((a, b) => a.ts - b.ts);
  const bursts = sorted.filter((s, i) => i > 0 && s.ts - sorted[i - 1]!.ts <= 2_000).length;
  const burstShare = sorted.length > 20 ? bursts / (sorted.length - 1) : 0;
  const relayer = swaps.length === 0 && txCount >= RULES.relayerTxs;
  const isBot = relayer || perDay >= RULES.botSwapsPerDay || burstShare >= RULES.botBurstShare;
  if (isBot) tags.push({ id: 'bot', label: 'Bot', reason: relayer ? 'Signs for other wallets, no trades of its own' : perDay >= RULES.botSwapsPerDay ? `${Math.round(perDay)} swaps a day` : `${pct(burstShare)} of swaps seconds apart` });

  const holds = entered.map((p) => p.holdMins).filter((x): x is number => x !== null);
  const medHold = median(holds);
  const medEntryMc = median(entered.map((p) => p.entryMcUsd).filter((x): x is number => x !== null));

  if (entered.length >= RULES.minTokens) {
    // Entry timing
    const timed = entered.filter((p) => p.secsAfterLaunch !== null);
    const fast = timed.filter((p) => p.secsAfterLaunch! <= RULES.sniperSecs).length;
    const withMc = entered.filter((p) => p.entryMcUsd !== null);
    const tiny = withMc.filter((p) => p.entryMcUsd! <= RULES.sniperMcUsd).length;
    if (timed.length >= 4 && fast / timed.length >= RULES.sniperShare) tags.push({ id: 'sniper', label: 'Sniper', reason: `${pct(fast / timed.length)} of buys within 2 min of launch` });
    else if (withMc.length >= 4 && tiny / withMc.length >= RULES.sniperMcShare) tags.push({ id: 'sniper', label: 'Sniper', reason: `${pct(tiny / withMc.length)} of buys under ${usd(RULES.sniperMcUsd)} market cap` });
    else if (medEntryMc !== null && medEntryMc <= RULES.earlyMcUsd) tags.push({ id: 'early', label: 'Early buyer', reason: `Median entry at ${usd(medEntryMc)} market cap` });

    // Holding style
    const closedShare = entered.filter((p) => p.closed).length / entered.length;
    const heldWeek = entered.filter((p) => !p.closed && now - p.firstBuyAt! >= 7 * 86_400_000).length / entered.length;
    if (medHold !== null && medHold <= RULES.flipperMins && closedShare >= RULES.flipperClosedShare) tags.push({ id: 'flipper', label: 'Flipper', reason: `Median hold ${dur(medHold)}` });
    else if (medHold !== null && medHold >= RULES.diamondMins) tags.push({ id: 'diamond', label: 'Diamond hands', reason: `Median hold ${dur(medHold)}` });
    else if (heldWeek >= RULES.diamondOpenShare) tags.push({ id: 'diamond', label: 'Diamond hands', reason: `${pct(heldWeek)} of tokens held over 7 days` });
    else if (medHold !== null && medHold >= RULES.swingMins[0] && medHold < RULES.swingMins[1]) tags.push({ id: 'swing', label: 'Swing trader', reason: `Median hold ${dur(medHold)}` });
    else if (medHold !== null && medHold > RULES.flipperMins && medHold < RULES.swingMins[0]) tags.push({ id: 'daytrader', label: 'Day trader', reason: `Median hold ${dur(medHold)}` });
  }

  // Results
  const wins = done.filter((p) => p.realizedUsd > 0).length;
  const realized = done.reduce((a, p) => a + p.realizedUsd, 0);
  const winRate = done.length ? wins / done.length : null;
  if (done.length >= RULES.smartMinTokens && winRate! >= RULES.smartWinRate && realized >= RULES.smartRealizedUsd)
    tags.push({ id: 'smart', label: 'Smart money', reason: `${pct(winRate!)} win rate, ${usd(realized)} realized` });

  // Size
  const medBuy = median(buys.map((s) => s.usd));
  if (portfolioUsd >= RULES.whalePortfolioUsd) tags.push({ id: 'whale', label: 'Whale', reason: `${usd(portfolioUsd)} portfolio` });
  else if (medBuy !== null && medBuy >= RULES.whaleBuyUsd) tags.push({ id: 'whale', label: 'Whale', reason: `Median buy ${usd(medBuy)}` });
  const volume = swaps.reduce((a, s) => a + s.usd, 0);
  if (!isBot && (swaps.length >= RULES.volumeSwaps || volume >= RULES.volumeUsd))
    tags.push({ id: 'volume', label: 'High volume', reason: swaps.length >= RULES.volumeSwaps ? `${swaps.length} swaps in 30 days` : `${usd(volume)} traded in 30 days` });

  return { tags, copyScore: copyScore({ isBot, sniper: tags.some((t) => t.id === 'sniper'), winRate, medianRoi: median(done.map((p) => p.roi!)), medHold, sample: done.length }), medHoldMins: medHold };
}

// 0–100: how well a follower could copy this wallet by hand. Win rate and returns count most;
// bots, snipers and minute-long holds are hard to follow in time.
export function copyScore(x: { isBot: boolean; sniper: boolean; winRate: number | null; medianRoi: number | null; medHold: number | null; sample: number }) {
  if (x.sample < 5 || x.winRate === null) return null;
  const roi = Math.max(0, Math.min(1, x.medianRoi ?? 0));
  const hold = x.medHold === null ? 0 : Math.max(0, Math.min(1, (x.medHold - 2) / 58)); // 2 min → 0, 60 min+ → 1
  const sample = Math.min(1, x.sample / 20);
  let s = x.winRate * 40 + roi * 20 + hold * 20 + sample * 10 + (x.isBot ? 0 : 10);
  if (x.isBot) s *= 0.5;
  if (x.sniper) s *= 0.7;
  return Math.round(s);
}
