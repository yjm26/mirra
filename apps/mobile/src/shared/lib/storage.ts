import { Platform } from 'react-native';
import type { StateStorage } from 'zustand/middleware';

// MMKV on device, localStorage on web.
function createStorage(): StateStorage {
  if (Platform.OS === 'web') {
    return {
      getItem: (k) => globalThis.localStorage?.getItem(k) ?? null,
      setItem: (k, v) => globalThis.localStorage?.setItem(k, v),
      removeItem: (k) => globalThis.localStorage?.removeItem(k),
    };
  }
  const { createMMKV } = require('react-native-mmkv') as typeof import('react-native-mmkv');
  const mmkv = createMMKV({ id: 'mirra' });
  return {
    getItem: (k) => mmkv.getString(k) ?? null,
    setItem: (k, v) => mmkv.set(k, v),
    removeItem: (k) => {
      mmkv.remove(k);
    },
  };
}

export const storage = createStorage();
