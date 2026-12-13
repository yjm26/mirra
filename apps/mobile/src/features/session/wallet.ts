import { SeekerConnect, SeekerConnectError } from '@solana-mobile/seeker-connect-react-native';
import { getBase64Decoder, getBase64Encoder } from '@solana/kit';
import { AppConfig } from '@/constants/app-config';
import { setPromptKind } from './walletPrompt';

// Mobile Wallet Adapter via Seeker Connect. Sign-In With Solana = connect + one signed message.
export type WalletFail = 'declined' | 'no_wallet' | 'failed';

const ready = SeekerConnect.configure({ identity: AppConfig.identity, chain: AppConfig.chain });

export async function signInWithWallet(): Promise<{ address: string } | { fail: WalletFail }> {
  try {
    await ready;
    setPromptKind('sign-in');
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

// Signs one base64 transaction in the wallet app and returns it signed, base64.
export async function signTransaction(base64: string): Promise<{ signed: string } | { fail: WalletFail }> {
  try {
    await ready;
    setPromptKind('trade');
    const [signed] = await SeekerConnect.signTransactions([new Uint8Array(getBase64Encoder().encode(base64))]);
    if (!signed) return { fail: 'failed' };
    return { signed: getBase64Decoder().decode(signed) };
  } catch (e) {
    const code = e instanceof SeekerConnectError ? e.code : null;
    if (code === 'no-wallet-found') return { fail: 'no_wallet' };
    if (code === 'authorization-declined' || code === 'request-declined' || code === 'cancelled') return { fail: 'declined' };
    return { fail: 'failed' };
  }
}
