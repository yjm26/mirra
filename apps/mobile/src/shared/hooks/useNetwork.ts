import NetInfo from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { useDevState } from '../lib/devState';

export function useIsOffline() {
  const [offline, setOffline] = useState(false);
  const forced = useDevState((s) => s.state === 'offline');
  useEffect(
    () => NetInfo.addEventListener((s) => setOffline(s.isConnected === false)),
    [],
  );
  return offline || forced;
}
