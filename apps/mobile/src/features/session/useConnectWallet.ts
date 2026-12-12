import { useState } from 'react';
import { useSession } from './store';
import { disconnectWallet, signInWithWallet } from './wallet';

export type ConnectStatus = 'idle' | 'connecting' | 'declined' | 'no_wallet' | 'failed';

// Opens the wallet app, asks for one Sign-In With Solana signature, keeps the address.
export function useConnectWallet() {
  const [status, setStatus] = useState<ConnectStatus>('idle');
  const setWallet = useSession((s) => s.setWallet);

  async function connect() {
    setStatus('connecting');
    const r = await signInWithWallet();
    if ('fail' in r) {
      setStatus(r.fail);
      return false;
    }
    setWallet(r.address);
    setStatus('idle');
    return true;
  }

  async function disconnect() {
    await disconnectWallet();
    setWallet(null);
  }

  return { status, connect, disconnect, setStatus };
}
