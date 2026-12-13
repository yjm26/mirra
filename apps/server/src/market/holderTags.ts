import { KNOWN } from '../wallets/labels.ts';
import type { Launch } from './launch.ts';
import type { Holder } from './market.ts';

// Top holders with tags from how and when they got in.
export const HOLDER_RULES = {
  earlyMcShare: 0.1, // entry MC at or under 10% of today's MC
  whalePct: 2, // share of supply
  sniperSecs: 120, // a buy this soon after launch is a snipe
};

export type HolderTag = { id: 'dev' | 'insider' | 'sniper' | 'early' | 'whale' | 'exchange' | 'pool'; label: string; reason: string };
export type TaggedHolder = Holder & { entryMcUsd: number | null; tags: HolderTag[] };

const secs = (ms: number) => `${Math.max(0, Math.round(ms / 1000))}s`;

export function tagHolder(h: Holder, l: Launch | null, supply: number | null, mcUsd: number | null, pools: string[] = [], devAddress: string | null = null): TaggedHolder {
  const tags: HolderTag[] = [];
  if (pools.includes(h.address)) return { ...h, entryMcUsd: null, tags: [{ id: 'pool', label: 'Liquidity pool', reason: 'Tokens sitting in a trading pool' }] };
  const entryMcUsd = h.avgBuyUsd && supply ? h.avgBuyUsd * supply : null;
  if (KNOWN[h.address]) tags.push({ id: 'exchange', label: KNOWN[h.address]!, reason: 'Known exchange wallet' });
  const first = l?.buyers[h.address];
  // Creator from the launch scan, or CoinGecko's developer address when there is no scan (older tokens).
  const dev = l?.creator ?? devAddress;
  if (dev && h.address === dev) tags.push({ id: 'dev', label: 'Dev', reason: 'Created the token' });
  else if (first && l) {
    const sameSlot = first.slot !== null && first.slot === l.slot;
    if (first.how === 'from_dev') tags.push({ id: 'insider', label: 'Insider', reason: 'Got tokens straight from the creator' });
    else if (sameSlot) tags.push({ id: 'insider', label: 'Insider', reason: 'Bought in the same block as launch' });
    else if (first.at - l.at <= HOLDER_RULES.sniperSecs * 1000) tags.push({ id: 'sniper', label: 'Sniper', reason: first.at - l.at < 1000 ? 'Bought in the first second after launch' : `Bought ${secs(first.at - l.at)} after launch` });
  }
  if (entryMcUsd !== null && mcUsd && entryMcUsd <= mcUsd * HOLDER_RULES.earlyMcShare && !tags.some((t) => t.id === 'sniper' || t.id === 'insider' || t.id === 'dev'))
    tags.push({ id: 'early', label: 'Early', reason: `Average entry at ${Math.round((entryMcUsd / mcUsd) * 100)}% of today's MC` });
  if (h.percentage >= HOLDER_RULES.whalePct && !tags.some((t) => t.id === 'exchange')) tags.push({ id: 'whale', label: 'Whale', reason: `Holds ${h.percentage.toFixed(1)}% of supply` });
  return { ...h, entryMcUsd, tags };
}

