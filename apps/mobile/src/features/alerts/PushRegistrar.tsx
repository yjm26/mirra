import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { z } from 'zod';
import { useSession } from '@/features/session';
import { useTradeDetail } from '@/features/token';
import { apiPost } from '@/shared/lib/api';

// Show trade alerts as banners even while the app is open.
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

const Registered = z.object({ ok: z.boolean(), following: z.number() });
const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;

async function pushToken() {
  if (Platform.OS === 'web' || !projectId) return null;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('trades', { name: 'Trades by wallets you track', importance: Notifications.AndroidImportance.HIGH });
  }
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}

// Keeps the server's copy of followed wallets and alert minimum in step with this phone,
// and opens the trade when a notification is tapped.
export function PushRegistrar() {
  const followed = useSession((s) => s.followed);
  const minUsd = useSession((s) => s.minAlertUsd);
  const openTrade = useTradeDetail((s) => s.open);

  useEffect(() => {
    let off = false;
    pushToken()
      .then((token) => {
        if (!token || off) return;
        return apiPost('/devices', { token, wallets: followed, minUsd }, Registered);
      })
      .catch((e: Error) => console.warn('push registration failed', e.message));
    return () => {
      off = true;
    };
  }, [followed, minUsd]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const open = (r: Notifications.NotificationResponse | null) => {
      const d = r?.notification.request.content.data as { wallet?: string; mint?: string } | undefined;
      if (d?.wallet && d.mint) openTrade(d.wallet, { address: d.mint, symbol: '', name: '', imageUrl: null });
    };
    Notifications.getLastNotificationResponseAsync().then(open).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [openTrade]);

  return null;
}
