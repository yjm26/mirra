import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import { z } from 'zod';
import { apiPost, LIVE_API } from '@/shared/lib/api';
import { storage } from '@/shared/lib/storage';
import { useSession } from './store';

const KEY = 'mirra-install-id';
const Ok = z.object({ ok: z.boolean() });
let lastPing = 0;

// A random id per install, made once. No name, no device id.
function installId() {
  const saved = storage.getItem(KEY);
  if (typeof saved === 'string' && saved) return saved;
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`;
  storage.setItem(KEY, id);
  return id;
}

function ping(wallet: string | null) {
  if (!LIVE_API) return;
  lastPing = Date.now();
  apiPost('/hello', { id: installId(), wallet, platform: Platform.OS, version: Constants.expoConfig?.version ?? null }, Ok).catch(() => {});
}

// Tells the server this install is open and which wallet is connected (admin user counts).
export function Presence() {
  const wallet = useSession((s) => s.walletAddress);
  useEffect(() => ping(wallet), [wallet]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastPing > 10 * 60_000) ping(useSession.getState().walletAddress);
    });
    return () => sub.remove();
  }, []);
  return null;
}
