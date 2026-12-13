import { useEffect } from 'react';
import { useShareIntent } from 'expo-share-intent';
import { openAddress } from '@/features/discover/openAddress';
import { openWallet } from '@/features/wallet-profile/open';
import { extractSolAddress } from './ClipboardBanner';
import { toast } from './Toast';

const WALLET_HINT = /\/(wallet|account|profile|address)\//i;
const WORD = /(?<![1-9A-HJ-NP-Za-km-z])[1-9A-HJ-NP-Za-km-z]{32,44}(?![1-9A-HJ-NP-Za-km-z])/;

// The first Solana address in shared text: inside a link first, then a bare address.
export function addressInText(raw: string): { address: string; wallet: boolean } | null {
  const url = raw.match(/(?:https?:\/\/|solana:)\S+/)?.[0];
  const fromUrl = url ? extractSolAddress(url) : null;
  if (url && fromUrl) return { address: fromUrl, wallet: WALLET_HINT.test(url) };
  const word = raw.match(WORD)?.[0];
  return word ? { address: word, wallet: false } : null;
}

// Text or a link shared to Mirra from another app's share menu opens the coin or wallet in it.
export function ShareHandler() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent();

  useEffect(() => {
    if (!hasShareIntent) return;
    const raw = [shareIntent.webUrl, shareIntent.text].filter(Boolean).join(' ');
    resetShareIntent();
    const hit = addressInText(raw);
    if (!hit) return void toast.error('No Solana address found');
    if (hit.wallet) openWallet(hit.address);
    else void openAddress(hit.address);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasShareIntent]);

  return null;
}
