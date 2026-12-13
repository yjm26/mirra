import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { findToken } from '@/features/discover/api';
import { useCoinSheet } from '@/features/token';
import { openWallet } from '@/features/wallet-profile/open';
import { extractSolAddress } from './ClipboardBanner';

const WALLET_HINT = /\/(wallet|account|profile|address)\//i;
const TOKEN_HINT = /(dexscreener\.com\/solana|pump\.fun|birdeye\.so\/token|solscan\.io\/token|mirra:\/\/token\/)/i;

// Handles Android Share Sheet (ACTION_SEND), Solana explorer links, and mirra:// deep links.
export function DeepLinkHandler() {
  const lastHandled = useRef<string | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const handleUrl = async (url: string | null) => {
      if (!url || url === lastHandled.current) return;
      // Ignore standard Expo dev-client launcher URLs that carry no Solana address.
      if (url.startsWith('exp+')) return;
      const addr = extractSolAddress(url);
      if (!addr) return;
      lastHandled.current = url;

      if (WALLET_HINT.test(url)) {
        openWallet(addr);
        return;
      }
      if (TOKEN_HINT.test(url)) {
        useCoinSheet.getState().open(addr);
        return;
      }
      const hit = await findToken(addr).catch(() => undefined);
      if (hit) useCoinSheet.getState().open(hit.address);
      else openWallet(addr);
    };

    Linking.getInitialURL()
      .then((u) => handleUrl(u))
      .catch(() => {});

    const sub = Linking.addEventListener('url', ({ url }) => {
      void handleUrl(url);
    });
    return () => sub.remove();
  }, []);

  return null;
}
