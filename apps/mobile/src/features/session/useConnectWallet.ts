import { useState } from 'react';
import { W } from '@/shared/lib/mock';
import { useSession } from './store';

export type ConnectStatus = 'idle' | 'connecting' | 'declined' | 'no_wallet';

// Stub until Mobile Wallet Adapter is wired: resolves to a sample address.
export function useConnectWallet() {
  const [status, setStatus] = useState<ConnectStatus>('idle');
  const setWallet = useSession((s) => s.setWallet);

  async function connect() {
    setStatus('connecting');
    await new Promise((r) => setTimeout(r, 900));
    setWallet(W.quiet);
    setStatus('idle');
    return true;
  }

  return { status, connect, setStatus };
}
