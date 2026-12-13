import { Platform } from 'react-native';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { z } from 'zod';
import { FeedItem } from '@/features/following/api';
import { useSession } from '@/features/session';
import { TokenInfo } from '@/features/token/api';
import { DEFAULT_RULES, useTracker } from '@/features/tracker/store';
import { money } from '@/features/tracker/copy';
import { apiGet } from '@/shared/lib/api';
import { formatPct, formatSignedPct, formatUsd } from '@/shared/lib/format';
import { storage } from '@/shared/lib/storage';
import { copyUsdFor, nameOf, sellShareFor } from './actions';
import { type AlertData, inAppAlert } from './inApp';
import { HELD_KEY, ownsCoin, SERVER_PUSH_KEY } from './owned';

export type { AlertData } from './inApp';

// Alerts while Mirra is closed, without a push server: Android wakes the app about every
// 15 minutes; it checks tracked wallets, price alerts, copied coins and dumps, and shows what is new.
export const ALERT_TASK = 'mirra-alerts';
const SEEN_KEY = 'mirra.alerts.seen.v2';
const SEEN_DUMPS_KEY = 'mirra.alerts.dumps.v1';
const MAX_DUMP_COINS = 10;
const DUMP_FRESH_MS = 60 * 60_000;
// SOL, USDC, USDT: no dev or whale to dump.
const NOT_DUMPABLE = new Set(['So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB']);

const Held = z.object({ holdings: z.array(z.object({ token: z.object({ address: z.string(), symbol: z.string().nullable().optional() }), valueUsd: z.number() })) });
const stable = (symbol?: string | null) => /^usd|usd$/i.test(symbol ?? '');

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

// title + body go to the system notification; data.line + data.cta make the in-app card.
export type Alert = { title: string; body: string; data: AlertData; category?: string };

export function tradeAlert(f: FeedItem): Alert {
  const buy = f.side === 'buy';
  const sellable = !buy && ownsCoin(f.token.address);
  const copy = `Copy ${money(copyUsdFor(f).usd)}`;
  const size = `${money(f.totalUsd)}${f.mcUsd ? ` at ${money(f.mcUsd)} MC` : ''}`;
  return {
    title: `${nameOf(f.wallet)} ${buy ? 'bought' : 'sold'} ${f.token.symbol}`,
    body: buy ? `${size}. ${copy}?` : `${size}.${sellable ? ' You hold it.' : ''}`,
    data: {
      kind: 'trade',
      wallet: f.wallet,
      mint: f.token.address,
      symbol: f.token.symbol,
      imageUrl: f.token.imageUrl,
      side: f.side,
      usd: f.totalUsd,
      mcUsd: f.mcUsd,
      share: buy ? null : sellShareFor(f),
      line: `${money(f.totalUsd)}${f.mcUsd ? ` · ${money(f.mcUsd)} MC` : ''}`,
      cta: buy ? 'copy' : sellable ? 'sell' : 'open',
      ctaLabel: buy ? copy : sellable ? 'Sell' : 'View',
    },
    category: buy ? `copy_${copy.replace(/[^0-9A-Za-z]/g, '')}` : sellable ? 'trade_sell' : 'view_only',
  };
}

// Copy buttons carry the amount ("Copy $50"), so each amount gets its own button set once.
const madeCategories = new Set<string>();
async function ensureCategory(a: Alert) {
  if (!a.category?.startsWith('copy_') || madeCategories.has(a.category)) return;
  await Notifications.setNotificationCategoryAsync(a.category, [
    { identifier: 'copy', buttonTitle: a.data.ctaLabel ?? 'Copy', options: { opensAppToForeground: true } },
    { identifier: 'open', buttonTitle: 'View', options: { opensAppToForeground: true } },
  ]).catch(() => {});
  madeCategories.add(a.category);
}

// All Mirra alerts stack under one group in the shade. While the app is open, the
// notification handler turns them into in-app cards instead (web has no notifications).
export const ALERT_GROUP = 'mirra-alerts';
export async function show(a: Alert) {
  if (Platform.OS === 'web') return inAppAlert(a.title, a.body, a.data);
  await ensureCategory(a);
  return Notifications.scheduleNotificationAsync({
    content: { title: a.title, body: a.body, data: a.data, sound: 'default', categoryIdentifier: a.category, threadIdentifier: ALERT_GROUP },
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
    const now = `Your ${money(c.usd)} copy is now ${money(c.usd * (1 + move))}`;
    await show({
      title: hit === 'tp' ? `${c.symbol} hit ${(move + 1).toFixed(1)}x` : `${c.symbol} down ${Math.round(-move * 100)}%`,
      body: `${now}. Sell?`,
      data: { kind: 'exit', wallet: c.wallet, mint: c.mint, symbol: c.symbol, imageUrl: c.imageUrl, side: 'sell', line: now, cta: 'sell', ctaLabel: 'Sell', danger: hit === 'sl' },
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
    const move = p / a.createdPriceUsd - 1;
    await show({
      title: `${a.symbol} is ${a.direction} ${formatUsd(a.targetPriceUsd)}`,
      body: `Now ${formatUsd(p)}, ${move >= 0 ? 'up' : 'down'} ${formatPct(Math.abs(move))} since you set it.`,
      data: { kind: 'price', mint: a.mint, symbol: a.symbol, imageUrl: a.imageUrl, side: 'buy', line: `Now ${formatUsd(p)} · ${formatSignedPct(move, 0)}`, cta: 'buy', ctaLabel: 'Buy' },
      category: 'price_hit',
    }).catch(() => {});
  }
}

// Coins in your connected wallet worth $1+, biggest first. Read again at most every 10 minutes.
async function heldMints(wallet: string | null): Promise<string[]> {
  if (!wallet) return [];
  let c: { wallet: string; at: number; mints: string[] } | null = null;
  try {
    const raw = storage.getItem(HELD_KEY);
    if (typeof raw === 'string') c = JSON.parse(raw);
  } catch {}
  const mine = c?.wallet === wallet ? c : null;
  if (mine && Date.now() - mine.at < 10 * 60_000) return mine.mints;
  const p = await apiGet(`/wallets/${wallet}`, Held).catch(() => null);
  if (!p) return mine?.mints ?? [];
  const mints = p.holdings
    .filter((h) => h.valueUsd >= 1 && !NOT_DUMPABLE.has(h.token.address) && !stable(h.token.symbol))
    .sort((a, b) => b.valueUsd - a.valueUsd)
    .map((h) => h.token.address);
  storage.setItem(HELD_KEY, JSON.stringify({ wallet, at: Date.now(), mints }));
  return mints;
}

// Dev / top-whale sells on coins you copied, hold or watch. Each sell alerts once; Sell only shows when you own the coin.
export async function checkDumpAlerts() {
  const s = useSession.getState();
  if (s.dumpAlertsEnabled === false) return;
  const t = useTracker.getState();
  const copied = t.copies.filter((c) => !c.alerted).map((c) => c.mint);
  const held = await heldMints(s.walletAddress);
  const owned = new Set([...copied, ...held]);
  const mints = [...new Set([...copied, ...held, ...(s.watchlist ?? []).map((w) => w.address)])].filter((m) => !NOT_DUMPABLE.has(m)).slice(0, MAX_DUMP_COINS);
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
    const latest = res.dumps.find((d) => !seenSet.has(d.txHash) && d.at > Date.now() - DUMP_FRESH_MS);
    if (!latest) continue;
    seenSet.add(latest.txHash);
    dirty = true;
    const who = latest.role === 'dev' ? 'Dev' : 'Top whale';
    const share = latest.pctSupply !== null ? `${latest.pctSupply.toFixed(1)}% of supply` : null;
    const mine = owned.has(mint);
    await show({
      title: `${who} sold ${res.token.symbol}`,
      body: `${money(latest.usd)} sold.${share ? ` They held ${share}.` : ''}${mine ? ' You hold it.' : ''}`,
      data: {
        kind: 'dump',
        mint: res.token.address,
        symbol: res.token.symbol,
        imageUrl: res.token.imageUrl,
        side: 'sell',
        usd: latest.usd,
        line: `${money(latest.usd)}${share ? ` · held ${share}` : ''}`,
        cta: mine ? 'sell' : 'open',
        ctaLabel: mine ? 'Sell' : 'View',
        danger: true,
      },
      category: mine ? 'trade_sell' : 'view_only',
    }).catch(() => {});
  }

  if (dirty) {
    storage.setItem(SEEN_DUMPS_KEY, JSON.stringify([...seenSet].slice(-200)));
  }
}

async function run() {
  const s = useSession.getState();
  const wallets = s.followed.filter((w) => !s.muted.includes(w));
  if (wallets.length && storage.getItem(SERVER_PUSH_KEY) !== '1') {
    const feed = await apiGet(`/feed?${new URLSearchParams({ wallets: wallets.join(','), top: '0' })}`, z.array(FeedItem));
    const fresh = freshTrades(wallets, feed).filter((f) => f.totalUsd >= s.minAlertUsd);
    for (const f of fresh.slice(0, 3)) await show(tradeAlert(f)).catch(() => {});
    if (fresh.length > 3) {
      await show({ title: `${fresh.length - 3} more trades`, body: 'From wallets you track.', data: { kind: 'more' } }).catch(() => {});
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
