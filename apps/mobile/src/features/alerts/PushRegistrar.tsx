import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { z } from 'zod';
import { useSession } from '@/features/session';
import { useFeed } from '@/features/following/api';
import { useTracker } from '@/features/tracker/store';
import { TokenInfo } from '@/features/token/api';
import { apiGet, apiPost } from '@/shared/lib/api';
import { storage } from '@/shared/lib/storage';
import { onNotificationsGranted, requestNotifications } from '@/shared/lib/permissions';
import { act } from './actions';
import { type AlertData, checkDumpAlerts, checkExits, checkPriceAlerts, freshTrades, show, syncBackgroundAlerts, tradeAlert } from './background';
import { inAppFromPush } from './inApp';
import { SERVER_PUSH_KEY } from './owned';

const native = Platform.OS !== 'web';

// App open: the alert shows as an in-app card and stays in the shade. App in back: normal banner.
// Buys get Copy, price hits get Buy, sells and dumps get Sell, right on the notification.
if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async (n) => {
      const open = AppState.currentState === 'active';
      if (open) inAppFromPush(n.request.content);
      return { shouldShowBanner: !open, shouldShowList: true, shouldPlaySound: !open, shouldSetBadge: false };
    },
  });
  Notifications.setNotificationCategoryAsync('trade_buy', [
    { identifier: 'copy', buttonTitle: 'Copy', options: { opensAppToForeground: true } },
    { identifier: 'open', buttonTitle: 'View', options: { opensAppToForeground: true } },
  ]).catch(() => {});
  Notifications.setNotificationCategoryAsync('trade_sell', [
    { identifier: 'sell', buttonTitle: 'Sell', options: { opensAppToForeground: true } },
    { identifier: 'open', buttonTitle: 'View', options: { opensAppToForeground: true } },
  ]).catch(() => {});
  Notifications.setNotificationCategoryAsync('view_only', [{ identifier: 'open', buttonTitle: 'View', options: { opensAppToForeground: true } }]).catch(() => {});
  Notifications.setNotificationCategoryAsync('price_hit', [
    { identifier: 'buy', buttonTitle: 'Buy', options: { opensAppToForeground: true } },
    { identifier: 'open', buttonTitle: 'View', options: { opensAppToForeground: true } },
  ]).catch(() => {});
}

const Registered = z.object({ ok: z.boolean(), following: z.number() });
const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;

async function channel() {
  if (Platform.OS === 'android') {
    // eslint-disable-next-line import/namespace -- enum comes through export *, which the plugin cannot follow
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
    for (const f of freshTrades(wallets, feed.data).filter((x) => x.totalUsd >= minUsd).slice(0, 3)) show(tradeAlert(f)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, feed.data, minUsd]);
}

// Take profit / stop loss on copied coins + token price target alerts + whale/dev dump alerts while open.
function useExitAlerts() {
  const open = useTracker((s) => s.copies.some((c) => !c.alerted));
  const hasPrice = useSession((s) => (s.priceAlerts ?? []).some((a) => !a.triggered));
  const watchDumps = useSession((s) => s.dumpAlertsEnabled !== false && ((s.watchlist ?? []).length > 0 || !!s.walletAddress));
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
  const [granted, setGranted] = useState(0);
  useEffect(() => onNotificationsGranted(() => setGranted((n) => n + 1)), []);
  // Allowed in system settings while Mirra was in the background: register on return.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' || server) return;
      Notifications.getPermissionsAsync()
        .then((p) => p.granted && setGranted((n) => n + 1))
        .catch(() => {});
    });
    return () => sub.remove();
  }, [server]);

  useEffect(() => {
    let off = false;
    pushToken()
      .then((token) => {
        if (!token || off) return;
        return apiPost('/devices', { token, wallets: followed, minUsd }, Registered).then(() => {
          storage.setItem(SERVER_PUSH_KEY, '1');
          if (!off) setServer(true);
        });
      })
      .catch((e: Error) => {
        storage.removeItem(SERVER_PUSH_KEY);
        console.warn('push registration failed', e.message);
      });
    return () => {
      off = true;
    };
  }, [followed, minUsd, granted]);

  // Ask for notifications the first time a wallet is tracked, when the reason is obvious.
  const tracking = followed.length > 0;
  useEffect(() => {
    if (!native) return;
    channel().catch(() => {});
    if (!tracking) return;
    Notifications.getPermissionsAsync()
      .then((p) => (p.status === 'undetermined' && p.canAskAgain ? requestNotifications() : null))
      .catch(() => {});
  }, [tracking]);

  useLocalAlerts(!server);
  useExitAlerts();

  // Background check (about every 15 min) while the app is closed. Trades skip it when the server pushes them;
  // price, take profit / stop loss and dump alerts always come from the phone.
  const copiesOpen = useTracker((s) => s.copies.some((c) => !c.alerted));
  const priceAlertsOpen = useSession((s) => (s.priceAlerts ?? []).some((a) => !a.triggered));
  const dumpsOpen = useSession((s) => s.dumpAlertsEnabled !== false && ((s.watchlist ?? []).length > 0 || !!s.walletAddress));
  useEffect(() => {
    syncBackgroundAlerts((!server && tracking) || copiesOpen || priceAlertsOpen || dumpsOpen).catch((e: Error) => console.warn('background alerts', e.message));
  }, [server, tracking, copiesOpen, priceAlertsOpen, dumpsOpen]);

  useEffect(() => {
    if (!native) return;
    const handle = (r: Notifications.NotificationResponse | null) => {
      if (!r) return;
      const id = r.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER ? 'open' : r.actionIdentifier;
      act(id, r.notification.request.content.data as AlertData);
      // Forget it, or the next normal launch would act on it again.
      Notifications.clearLastNotificationResponseAsync().catch(() => {});
    };
    Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(handle);
    return () => sub.remove();
  }, []);

  return null;
}
