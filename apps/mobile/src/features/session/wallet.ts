import { SeekerConnect, SeekerConnectError } from '@solana-mobile/seeker-connect-react-native';

// Mobile Wallet Adapter via Seeker Connect. Sign-In With Solana = connect + one signed message.
export type WalletFail = 'declined' | 'no_wallet' | 'failed';

const ready = SeekerConnect.configure({
  identity: { name: 'Mirra', uri: 'https://github.com/yjm26/mirra' },
  chain: 'solana:mainnet',
});

export async function signInWithWallet(): Promise<{ address: string } | { fail: WalletFail }> {
  try {
    await ready;
    const r = await SeekerConnect.signIn({ statement: 'Sign in to Mirra. This is not a transaction and costs nothing.' });
    return { address: r.address };
  } catch (e) {
    const code = e instanceof SeekerConnectError ? e.code : null;
    if (code === 'no-wallet-found') return { fail: 'no_wallet' };
    if (code === 'authorization-declined' || code === 'request-declined' || code === 'cancelled') return { fail: 'declined' };
    return { fail: 'failed' };
  }
}

export async function disconnectWallet() {
  try {
    await ready;
    await SeekerConnect.disconnect();
  } catch {
    // Already gone.
  }
}
