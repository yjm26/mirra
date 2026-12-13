import { useSession } from '@/features/session';
import { useTracker } from '@/features/tracker/store';
import { storage } from '@/shared/lib/storage';

// Last read of the connected wallet's coins, written by the dump check.
export const HELD_KEY = 'mirra.alerts.held.v1';
// Set while the server sends trade pushes, so the phone stops checking trades itself.
export const SERVER_PUSH_KEY = 'mirra.push.server';

// You own the coin when a copy is open or your wallet held it at the last read.
export function ownsCoin(mint: string) {
  if (useTracker.getState().copies.some((c) => c.mint === mint)) return true;
  try {
    const raw = storage.getItem(HELD_KEY);
    const held = typeof raw === 'string' ? (JSON.parse(raw) as { wallet?: string; mints?: string[] }) : null;
    return held?.wallet === useSession.getState().walletAddress && (held?.mints ?? []).includes(mint);
  } catch {
    return false;
  }
}
