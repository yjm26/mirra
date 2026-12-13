import { Platform } from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { z } from 'zod';
import { FeedItem } from '@/features/following/api';
import { useSession } from '@/features/session';
import { TokenInfo } from '@/features/token/api';
import { DEFAULT_RULES, spentToday, useTracker } from '@/features/tracker/store';
import { judge, money } from '@/features/tracker/copy';
import { apiGet } from '@/shared/lib/api';
import { formatUsd, shortAddress } from '@/shared/lib/format';
import { storage } from '@/shared/lib/storage';

// Alerts while Mirra is closed, without a push server: Android wakes the app about every
// 15 minutes, it checks tracked wallets and copied coins, and shows what is new.
export const ALERT_TASK = 'mirra-alerts';
const SEEN_KEY = 'mirra.alerts.seen.v2';
const SEEN_DUMPS_KEY = 'mirra.alerts.dumps.v1';

const DumpsRes = z.object({
  token: z.object({ address: z.string(), symbol: z.string(), imageUrl: z.string().nullable() }),
  dumps: z.array(
    z.object({
      txHash: z.string(),
      at: z.number(),
      wallet: z.string(),
      role: z.enum(['dev', 'whale']),
      usd: z.number(),
      pctSupply: z.number().nullable(),
    }),
  ),
});

type Seen = { ids: string[]; since: Record<string, number> };

// New trades not alerted yet, shared by in-app and background checks so nothing shows twice.
// Each wallet starts counting when first checked; ids (not a time mark) catch trades that sync late.
export function freshTrades(wallets: string[], feed: FeedItem[], now = Date.now()) {
  let seen: Seen = { ids: [], since: {} };
  const raw = storage.getItem(SEEN_KEY);
  try {
    if (typeof raw === 'string') seen = { ...seen, ...JSON.parse(raw) };
  } catch {}
  const ids = new Set(seen.ids);
  const since: Record<string, number> = {};
  for (const w of wallets) since[w] = seen.since[w] ?? now;
  const fresh = feed
    .filter((f) => {
      const from = since[f.wallet];
      return !ids.has(f.id) && from !== undefined && f.at > from;
    })
    .sort((x, y) => y.at - x.at);
  const keep = [...new Set([...feed.map((f) => f.id), ...seen.ids])].slice(0, 500);
  storage.setItem(SEEN_KEY, JSON.stringify({ ids: keep, since }));
  return fresh;
}

export type AlertData = { wallet?: string; mint?: string; symbol?: string; imageUrl?: string | null; side?: string; usd?: number; mcUsd?: number | null };

const nameOf = (wallet: string) => useTracker.getState().labels[wallet] ?? shortAddress(wallet);

export function tradeAlert(f: FeedItem) {
  const t = useTracker.getState();
  const rules = t.rules[f.wallet];
  const v = rules?.on && f.side === 'buy' ? judge(f, rules, spentToday(t, f.wallet)) : null;
  return {
    title: `${nameOf(f.wallet)} ${f.side === 'buy' ? 'bought' : 'sold'} ${f.token.symbol}`,
    body: `${money(f.totalUsd)}${f.mcUsd ? ` at ${money(f.mcUsd)} MC` : ''}${v?.ok ? ` · Copy ${money(v.usd)} ready` : ''}`,
    data: { wallet: f.wallet, mint: f.token.address, symbol: f.token.symbol, imageUrl: f.token.imageUrl, side: f.side, usd: f.totalUsd, mcUsd: f.mcUsd } as AlertData,
    category: (f.side === 'buy' ? 'trade_buy' : 'trade_sell') as 'trade_buy' | 'trade_sell',
  };
}

export function show(a: { title: string; body: string; data: AlertData; category: 'trade_buy' | 'trade_sell' }) {
  return Notifications.scheduleNotificationAsync({
    content: { title: a.title, body: a.body, data: a.data, sound: 'default', categoryIdentifier: a.category },
    trigger: Platform.OS === 'android' ? { channelId: 'trades' } : null,
  });
}

// Take profit / stop loss on copied coins; marks each so it alerts once.
export async function checkExits(price: (mint: string) => Promise<number | null>) {
  const t = useTracker.getState();
  for (const c of t.copies.filter((x) => !x.alerted).slice(0, 10)) {
    const p = await price(c.mint).catch(() => null);
    if (!p) continue;
    const r = { ...DEFAULT_RULES, ...t.rules[c.wallet] };
    const move = p / c.entryPrice - 1;
    const hit = r.tp != null && move >= r.tp ? 'tp' : r.sl != null && move <= -r.sl ? 'sl' : null;
    if (!hit) continue;
    useTracker.getState().markCopy(c.id, hit);
    await show({
      title: hit === 'tp' ? `${c.symbol} hit ${(move + 1).toFixed(1)}x` : `${c.symbol} down ${Math.round(-move * 100)}%`,
      body: `Your ${money(c.usd)} copy is now ${money(c.usd * (1 + move))}. Sell?`,
      data: { wallet: c.wallet, mint: c.mint, symbol: c.symbol, imageUrl: c.imageUrl, side: 'sell' },
      category: 'trade_sell',
    }).catch(() => {});
  }
}

// User-configured token price target alerts; marks each so it fires once.
export async function checkPriceAlerts(price: (mint: string) => Promise<number | null>) {
  const s = useSession.getState();
  const active = (s.priceAlerts ?? []).filter((a) => !a.triggered).slice(0, 12);
  for (const a of active) {
    const p = await price(a.mint).catch(() => null);
    if (!p) continue;
    const hit = a.direction === 'above' ? p >= a.targetPriceUsd : p <= a.targetPriceUsd;
    if (!hit) continue;
    s.markPriceAlert(a.id);
    await show({
      title: `${a.symbol} ${a.direction === 'above' ? 'above' : 'below'} ${formatUsd(a.targetPriceUsd)}`,
      body: `Now ${formatUsd(p)}. Tap Buy to swap on Solana.`,
      data: { mint: a.mint, symbol: a.symbol, imageUrl: a.imageUrl, side: 'buy' },
      category: 'trade_buy',
    }).catch(() => {});
  }
}

// Whale / Dev dump alerts on watched or copied tokens; each tx fires once with a 1-tap Sell action.
export async function checkDumpAlerts() {
  const s = useSession.getState();
  if (s.dumpAlertsEnabled === false) return;
  const t = useTracker.getState();
  const mints = [...new Set([...(s.watchlist ?? []).map((w) => w.address), ...t.copies.filter((c) => !c.alerted).map((c) => c.mint)])].slice(0, 8);
  if (!mints.length) return;

  let seen: string[] = [];
  const raw = storage.getItem(SEEN_DUMPS_KEY);
  try {
    if (typeof raw === 'string') seen = JSON.parse(raw);
  } catch {}
  const seenSet = new Set(seen);
  let dirty = false;

  for (const mint of mints) {
    const res = await apiGet(`/tokens/${mint}/dumps`, DumpsRes).catch(() => null);
    if (!res || !res.dumps.length) continue;
    const latest = res.dumps.find((d) => !seenSet.has(d.txHash));
    if (!latest) continue;
    seenSet.add(latest.txHash);
    dirty = true;
    const who = latest.role === 'dev' ? 'Dev' : 'Top whale';
    const pct = latest.pctSupply !== null ? ` (${latest.pctSupply.toFixed(1)}% holder)` : '';
    await show({
      title: `${who} sold ${res.token.symbol}`,
      body: `${money(latest.usd)} sold${pct}. Tap Sell to exit.`,
      data: { mint: res.token.address, symbol: res.token.symbol, imageUrl: res.token.imageUrl, side: 'sell', usd: latest.usd },
      category: 'trade_sell',
    }).catch(() => {});
  }

  if (dirty) {
    storage.setItem(SEEN_DUMPS_KEY, JSON.stringify([...seenSet].slice(-200)));
  }
}

async function run() {
  const s = useSession.getState();
  const wallets = s.followed.filter((w) => !s.muted.includes(w));
  if (wallets.length) {
    const feed = await apiGet(`/feed?${new URLSearchParams({ wallets: wallets.join(','), top: '0' })}`, z.array(FeedItem));
    const fresh = freshTrades(wallets, feed).filter((f) => f.totalUsd >= s.minAlertUsd);
    for (const f of fresh.slice(0, 3)) await show(tradeAlert(f)).catch(() => {});
    if (fresh.length > 3) {
      await show({ title: `${fresh.length - 3} more trades`, body: 'From wallets you track. Open Mirra to see them.', data: {}, category: 'trade_buy' }).catch(() => {});
    }
  }
  const fetchPrice = async (mint: string) => (await apiGet(`/tokens/${mint}`, TokenInfo)).priceUsd;
  await checkExits(fetchPrice);
  await checkPriceAlerts(fetchPrice);
  await checkDumpAlerts();
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask(ALERT_TASK, async () => {
    try {
      await run();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

// On while any wallet is tracked or a copy is open; off otherwise.
export async function syncBackgroundAlerts(on: boolean) {
  if (Platform.OS === 'web') return;
  const registered = await TaskManager.isTaskRegisteredAsync(ALERT_TASK);
  if (on && !registered) {
    if ((await BackgroundTask.getStatusAsync()) !== BackgroundTask.BackgroundTaskStatus.Available) return;
    await BackgroundTask.registerTaskAsync(ALERT_TASK, { minimumInterval: 15 });
  } else if (!on && registered) await BackgroundTask.unregisterTaskAsync(ALERT_TASK);
}
