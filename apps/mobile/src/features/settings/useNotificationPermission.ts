import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

export type PermissionState = 'unknown' | 'granted' | 'denied' | 'undetermined' | 'unsupported';

export function useNotificationPermission() {
  const [state, setState] = useState<PermissionState>(Platform.OS === 'web' ? 'unsupported' : 'unknown');

  const refresh = useCallback(async () => {
    if (Platform.OS === 'web') return;
    const p = await Notifications.getPermissionsAsync();
    setState(p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied');
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function request() {
    if (state === 'denied') return Linking.openSettings();
    const p = await Notifications.requestPermissionsAsync();
    setState(p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied');
  }

  return { state, request, refresh };
}
