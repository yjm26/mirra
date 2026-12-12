import { W } from '@/shared/lib/mock';

// Web has no Mobile Wallet Adapter. Dev preview signs in as a sample wallet; production web says no wallet.
export type WalletFail = 'declined' | 'no_wallet' | 'failed';

export async function signInWithWallet(): Promise<{ address: string } | { fail: WalletFail }> {
  if (!__DEV__) return { fail: 'no_wallet' };
  await new Promise((r) => setTimeout(r, 600));
  return { address: W.quiet };
}

export async function disconnectWallet() {}

// No wallet on web: trades stay a preview.
export async function signTransaction(_base64: string): Promise<{ signed: string } | { fail: WalletFail }> {
  return { fail: 'no_wallet' };
}
