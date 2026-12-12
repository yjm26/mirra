import { useEffect, useRef, useState } from 'react';
import { useQueries } from '@tanstack/react-query';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { z } from 'zod';
import { useSession } from '@/features/session';
import { useFeed, type FeedItem } from '@/features/following/api';
import { TokenInfo } from '@/features/token/api';
import { useTradeDetail, useTradeSheet } from '@/features/token';
import { DEFAULT_RULES, spentToday, useTracker } from '@/features/tracker/store';
import { judge, money } from '@/features/tracker/copy';
import { apiGet, apiPost } from '@/shared/lib/api';
import { shortAddress } from '@/shared/lib/format';
import { toast } from '@/shared/ui';

const native = Platform.OS !== 'web';

// Banners even while the app is open; buys get Copy, sells get Sell, right on the notification.
if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  Notifications.setNotificationCategoryAsync('trade_buy', [
    { identifier: 'copy', buttonTitle: 'Copy', options: { opensAppToForeground: true } },
    { identifier: 'open', buttonTitle: 'View', options: { opensAppToForeground: true } },
  ]).catch(() => {});
  Notifications.setNotificationCategoryAsync('trade_sell', [
    { identifier: 'sell', buttonTitle: 'Sell', options: { opensAppToForeground: true } },
    { identifier: 'open', buttonTitle: 'View', options: { opensAppToForeground: true } },
  ]).catch(() => {});
}

const Registered = z.object({ ok: z.boolean(), following: z.number() });
const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;

type AlertData = { wallet?: string; mint?: string; symbol?: string; imageUrl?: string | null; side?: string; usd?: number; mcUsd?: number | null };

async function channel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('trades', { name: 'Trades by wallets you track', importance: Notifications.AndroidImportance.HIGH });
  }
}

async function pushToken() {
  if (!native || !projectId) return null;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return null;
  await channel();
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

const nameOf = (wallet: string) => useTracker.getState().labels[wallet] ?? shortAddress(wallet);

// What a tap or button does: Copy opens the buy at your copy size, Sell opens the sell, else the trade.
function act(action: string, d: AlertData) {
  if (!d.wallet || !d.mint) return;
  const token = { address: d.mint, symbol: d.symbol ?? '', name: d.symbol ?? '', imageUrl: d.imageUrl ?? null };
  if (action === 'copy') {
    const t = useTracker.getState();
    const rules = t.rules[d.wallet] ?? DEFAULT_RULES;
    const item = { id: '', wallet: d.wallet, side: 'buy', token, totalUsd: d.usd ?? 0, mcUsd: d.mcUsd ?? null, at: Date.now(), position: null } as FeedItem;
    const v = judge(item, rules, spentToday(t, d.wallet));
    const usd = rules.on && v.ok && v.usd > 0 ? v.usd : useSession.getState().quickBuyUsd;
    useTradeSheet.getState().open(token, 'buy', null, usd, { who: nameOf(d.wallet), mcUsd: d.mcUsd ?? 0, maxLate: rules.maxLate, copyOf: d.wallet });
  } else if (action === 'sell') useTradeSheet.getState().open(token, 'sell', null);
  else useTradeDetail.getState().open(d.wallet, token);
}

// Alerts from this phone: polls trades of tracked wallets and shows each new one over your minimum.
// Runs only when server push is not set up, so a trade never alerts twice.
function useLocalAlerts(enabled: boolean) {
  const followed = useSession((s) => s.followed);
  const muted = useSession((s) => s.muted);
  const minUsd = useSession((s) => s.minAlertUsd);
  const wallets = followed.filter((w) => !muted.includes(w));
  const feed = useFeed('following', enabled ? wallets : []);
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!enabled || !feed.data) return;
    if (!seen.current) {
      seen.current = new Set(feed.data.map((f) => f.id));
      return;
    }
    const fresh = feed.data.filter((f) => !seen.current!.has(f.id));
    for (const f of feed.data) seen.current.add(f.id);
    for (const f of fresh.filter((x) => x.totalUsd >= minUsd).slice(0, 3)) {
      const t = useTracker.getState();
      const rules = t.rules[f.wallet];
      const v = rules?.on && f.side === 'buy' ? judge(f, rules, spentToday(t, f.wallet)) : null;
      const title = `${nameOf(f.wallet)} ${f.side === 'buy' ? 'bought' : 'sold'} ${f.token.symbol}`;
      const body = `${money(f.totalUsd)}${f.mcUsd ? ` at ${money(f.mcUsd)} MC` : ''}${v?.ok ? ` · Copy ${money(v.usd)} ready` : ''}`;
      const data: AlertData = { wallet: f.wallet, mint: f.token.address, symbol: f.token.symbol, imageUrl: f.token.imageUrl, side: f.side, usd: f.totalUsd, mcUsd: f.mcUsd };
      notify(title, body, data, f.side === 'buy' ? 'trade_buy' : 'trade_sell');
    }
  }, [enabled, feed.data, minUsd]);
}

function notify(title: string, body: string, data: AlertData, category: 'trade_buy' | 'trade_sell') {
  if (!native) return toast.ok(title, body);
  Notifications.scheduleNotificationAsync({
    content: { title, body, data, sound: 'default', categoryIdentifier: category },
    trigger: Platform.OS === 'android' ? { channelId: 'trades' } : null,
  }).catch(() => {});
}

// Take profit / stop loss on coins bought by copying: one alert each, with a Sell button.
function useExitAlerts() {
  const copies = useTracker((s) => s.copies);
  const open = copies.filter((c) => !c.alerted).slice(0, 10);
  const prices = useQueries({
    queries: open.map((c) => ({
      queryKey: ['token', c.mint],
      queryFn: ({ signal }: { signal: AbortSignal }) => apiGet(`/tokens/${c.mint}`, TokenInfo, signal),
      refetchInterval: 60_000,
      staleTime: 30_000,
    })),
  });
  const stamp = prices.map((p) => p.dataUpdatedAt).join(',');

  useEffect(() => {
    const t = useTracker.getState();
    open.forEach((c, i) => {
      const price = prices[i]?.data?.priceUsd;
      if (!price) return;
      const r = { ...DEFAULT_RULES, ...t.rules[c.wallet] };
      const move = price / c.entryPrice - 1;
      const hit = r.tp !== null && move >= r.tp ? 'tp' : r.sl !== null && move <= -r.sl ? 'sl' : null;
      if (!hit) return;
      t.markCopy(c.id, hit);
      const now = c.usd * (1 + move);
      notify(
        hit === 'tp' ? `${c.symbol} hit ${(move + 1).toFixed(1)}x` : `${c.symbol} down ${Math.round(-move * 100)}%`,
        `Your ${money(c.usd)} copy is now ${money(now)}. Sell?`,
        { wallet: c.wallet, mint: c.mint, symbol: c.symbol, imageUrl: c.imageUrl, side: 'sell' },
        'trade_sell',
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp]);
}

// Server push when the app has an Expo project; otherwise alerts from the phone while Mirra runs.
// Also handles taps and the Copy / Sell buttons.
export function PushRegistrar() {
  const followed = useSession((s) => s.followed);
  const minUsd = useSession((s) => s.minAlertUsd);
  const [server, setServer] = useState(false);

  useEffect(() => {
    let off = false;
    pushToken()
      .then((token) => {
        if (!token || off) return;
        return apiPost('/devices', { token, wallets: followed, minUsd }, Registered).then(() => {
          if (!off) setServer(true);
        });
      })
      .catch((e: Error) => console.warn('push registration failed', e.message));
    return () => {
      off = true;
    };
  }, [followed, minUsd]);

  // Ask for notifications the first time a wallet is tracked, when the reason is obvious.
  const tracking = followed.length > 0;
  useEffect(() => {
    if (!native) return;
    channel().catch(() => {});
    if (!tracking) return;
    Notifications.getPermissionsAsync()
      .then((p) => (p.status === 'undetermined' && p.canAskAgain ? Notifications.requestPermissionsAsync() : null))
      .catch(() => {});
  }, [tracking]);

  useLocalAlerts(!server);
  useExitAlerts();

  useEffect(() => {
    if (!native) return;
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const id = r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER ? 'open' : r.actionIdentifier;
      act(id, r.notification.request.content.data as AlertData);
    };
    Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);

  return null;
}
