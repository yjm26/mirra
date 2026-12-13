import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { notifyGranted, requestNotifications } from '@/shared/lib/permissions';

export type PermissionState = 'unknown' | 'granted' | 'denied' | 'undetermined' | 'unsupported';

export function useNotificationPermission() {
  const [state, setState] = useState<PermissionState>(Platform.OS === 'web' ? 'unsupported' : 'unknown');
  const was = useRef<PermissionState>('unknown');

  const refresh = useCallback(async () => {
    if (Platform.OS === 'web') return;
    const p = await Notifications.getPermissionsAsync();
    const next: PermissionState = p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
    // Allowed from the settings page: register for push right away.
    if (next === 'granted' && was.current !== 'unknown' && was.current !== 'granted') notifyGranted();
    was.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    refresh();
    // Check again on return from system settings.
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refresh());
    return () => sub.remove();
  }, [refresh]);

  async function request() {
    if (state === 'denied') return Linking.openSettings();
    await requestNotifications(true);
    await refresh();
  }

  return { state, request, refresh };
}
