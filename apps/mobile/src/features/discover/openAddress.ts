import { useCoinSheet } from '@/features/token';
import { openWallet } from '@/features/wallet-profile/open';
import { resolveAddress, type Resolved } from './api';

// Opens a scanned, pasted or linked address as a coin or a wallet, whichever it is.
export async function openAddress(address: string, guess: Resolved['kind'] = 'token') {
  const r = await resolveAddress(address, guess);
  if (r.kind === 'token') useCoinSheet.getState().open(r.address);
  else openWallet(r.address);
  return r;
}
