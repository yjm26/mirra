import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { z } from 'zod';
import { useSession } from '@/features/session';
import { useFeed, type FeedItem } from '@/features/following/api';
import { useTradeDetail, useTradeSheet } from '@/features/token';
import { DEFAULT_RULES, spentToday, useTracker } from '@/features/tracker/store';
import { judge } from '@/features/tracker/copy';
import { TokenInfo } from '@/features/token/api';
import { apiGet, apiPost } from '@/shared/lib/api';
import { type AlertData, checkDumpAlerts, checkExits, checkPriceAlerts, freshTrades, show, syncBackgroundAlerts, tradeAlert } from './background';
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

// What a tap or button does: Copy opens the buy at your copy size, Sell opens the sell, else the trade or token.
function act(action: string, d: AlertData) {
  if (!d.mint) return;
  const token = { address: d.mint, symbol: d.symbol ?? '', name: d.symbol ?? '', imageUrl: d.imageUrl ?? null };
  if (action === 'copy') {
    if (!d.wallet) {
      useTradeSheet.getState().open(token, 'buy', null, useSession.getState().quickBuyUsd);
      return;
    }
    const t = useTracker.getState();
    const rules = t.rules[d.wallet] ?? DEFAULT_RULES;
    const item = { id: '', wallet: d.wallet, side: 'buy', token, totalUsd: d.usd ?? 0, mcUsd: d.mcUsd ?? null, at: Date.now(), position: null } as FeedItem;
    const v = judge(item, rules, spentToday(t, d.wallet));
    const usd = rules.on && v.ok && v.usd > 0 ? v.usd : useSession.getState().quickBuyUsd;
    useTradeSheet.getState().open(token, 'buy', null, usd, { who: nameOf(d.wallet), mcUsd: d.mcUsd ?? 0, maxLate: rules.maxLate, copyOf: d.wallet });
  } else if (action === 'sell') useTradeSheet.getState().open(token, 'sell', null);
  else if (d.wallet) useTradeDetail.getState().open(d.wallet, token);
  else useTradeSheet.getState().open(token, 'buy', null);
}

// In-app alerts: polls trades of tracked wallets every 30s and shows each new one over your minimum.
// Shares what was already alerted with the background check, so a trade never alerts twice.
function useLocalAlerts(enabled: boolean) {
  const followed = useSession((s) => s.followed);
  const muted = useSession((s) => s.muted);
  const minUsd = useSession((s) => s.minAlertUsd);
  const wallets = followed.filter((w) => !muted.includes(w));
  const feed = useFeed('following', enabled ? wallets : []);

  useEffect(() => {
    if (!enabled || !feed.data) return;
    for (const f of freshTrades(wallets, feed.data).filter((x) => x.totalUsd >= minUsd).slice(0, 3)) notify(tradeAlert(f));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, feed.data, minUsd]);
}

function notify(a: ReturnType<typeof tradeAlert>) {
  if (!native) return toast.ok(a.title, a.body);
  show(a).catch(() => {});
}

// Take profit / stop loss on copied coins + token price target alerts + whale/dev dump alerts while open.
function useExitAlerts() {
  const open = useTracker((s) => s.copies.some((c) => !c.alerted));
  const hasPrice = useSession((s) => (s.priceAlerts ?? []).some((a) => !a.triggered));
  const watchDumps = useSession((s) => s.dumpAlertsEnabled !== false && (s.watchlist ?? []).length > 0);
  useEffect(() => {
    if (!open && !hasPrice && !watchDumps) return;
    const fetchPrice = async (mint: string) => (await apiGet(`/tokens/${mint}`, TokenInfo)).priceUsd;
    const tick = () => {
      if (open) void checkExits(fetchPrice).catch(() => {});
      if (hasPrice) void checkPriceAlerts(fetchPrice).catch(() => {});
      if (open || watchDumps) void checkDumpAlerts().catch(() => {});
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [open, hasPrice, watchDumps]);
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

  // Background check (about every 15 min) while the app is closed.
  const copiesOpen = useTracker((s) => s.copies.some((c) => !c.alerted));
  const priceAlertsOpen = useSession((s) => (s.priceAlerts ?? []).some((a) => !a.triggered));
  const dumpsOpen = useSession((s) => s.dumpAlertsEnabled !== false && (s.watchlist ?? []).length > 0);
  useEffect(() => {
    syncBackgroundAlerts(!server && (tracking || copiesOpen || priceAlertsOpen || dumpsOpen)).catch((e: Error) => console.warn('background alerts', e.message));
  }, [server, tracking, copiesOpen, priceAlertsOpen, dumpsOpen]);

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
