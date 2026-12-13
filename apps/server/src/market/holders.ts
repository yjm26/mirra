import { launch } from './launch.ts';
import { tagHolder, type HolderTag } from './holderTags.ts';
import { holders, token } from './market.ts';
import { tokenInfo } from './safety.ts';

const LAUNCH_WAIT_MS = 2500; // answer without launch tags if the scan takes longer; the app polls while pending
const LAUNCH_MAX_AGE_MS = 30 * 86_400_000; // sniper and insider tags only matter on young tokens

export async function taggedHolders(mint: string) {
  const [list, t, info] = await Promise.all([holders(mint), token(mint), tokenInfo(mint).catch(() => null)]);
  const old = t.poolCreatedAt !== null && Date.now() - t.poolCreatedAt > LAUNCH_MAX_AGE_MS;
  const scan = old ? Promise.resolve(null) : launch(mint).catch(() => null);
  const l = await Promise.race([scan, new Promise<'pending'>((r) => setTimeout(() => r('pending'), LAUNCH_WAIT_MS))]);
  const found = l === 'pending' ? null : l;
  const ready = found && info?.developer_address ? { ...found, creator: info.developer_address } : found;
  const mc = t.fdvUsd;
  const tagged = list.map((h) => tagHolder(h, ready, t.supply, mc, t.pools, info?.developer_address ?? null));
  const pct = (id: HolderTag['id']) => tagged.filter((h) => h.tags.some((x) => x.id === id)).reduce((a, h) => a + h.percentage, 0);
  return {
    holders: tagged,
    summary: { top10Pct: tagged.slice(0, 10).reduce((a, h) => a + h.percentage, 0), sniperPct: pct('sniper'), insiderPct: pct('insider') + pct('dev'), earlyPct: pct('early') },
    launch: ready ? { at: ready.at, scannedUntil: ready.scannedUntil, trades: ready.trades } : null,
    pending: l === 'pending',
    launchSkipped: old,
  };
}
