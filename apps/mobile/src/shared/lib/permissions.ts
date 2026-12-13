import { AppState, Linking, PermissionsAndroid, Platform, type Permission } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';

// Android runtime prompts go through React Native's own module.
export async function askAndroid(permission: Permission): Promise<boolean> {
  try {
    return (await PermissionsAndroid.request(permission)) === PermissionsAndroid.RESULTS.GRANTED;
  } catch (e) {
    console.warn('permission request failed', permission, e instanceof Error ? e.message : e);
    return false;
  }
}

// True if a system dialog takes over the screen within the wait, false if nothing showed up.
function dialogShown(ms = 1500) {
  return new Promise<boolean>((resolve) => {
    const t = setTimeout(() => {
      sub.remove();
      resolve(false);
    }, ms);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') return;
      clearTimeout(t);
      sub.remove();
      resolve(true);
    });
  });
}

// Asks for a permission after a tap; if no system dialog appears, opens Mirra's settings page.
export async function askOrSettings(permission: Permission) {
  const asked = askAndroid(permission);
  if (await dialogShown()) return asked;
  if (await PermissionsAndroid.check(permission)) return true;
  await Linking.openSettings();
  return false;
}

function openNotificationSettings() {
  const pkg = Constants.expoConfig?.android?.package;
  if (!pkg) return Linking.openSettings();
  return Linking.sendIntent('android.settings.APP_NOTIFICATION_SETTINGS', [{ key: 'android.provider.extra.APP_PACKAGE', value: pkg }]).catch(() =>
    Linking.openSettings(),
  );
}

const grantedListeners = new Set<() => void>();

// Lets push registration run again the moment notifications are allowed.
export function onNotificationsGranted(fn: () => void) {
  grantedListeners.add(fn);
  return () => {
    grantedListeners.delete(fn);
  };
}

export function notifyGranted() {
  grantedListeners.forEach((fn) => fn());
}

// `fromTap`: the person pressed a button, so a settings page is a fair fallback; startup asks never leave the app.
export async function requestNotifications(fromTap = false) {
  if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
    const asked = askAndroid(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    // Some release builds never open the system dialog; then the app's notification settings do the job.
    if (await dialogShown()) await asked;
    else if (fromTap && !(await Notifications.getPermissionsAsync()).granted) await openNotificationSettings();
  } else {
    await Notifications.requestPermissionsAsync();
  }
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) notifyGranted();
  return p;
}
