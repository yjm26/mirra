import { resolveAddress } from '@/features/discover/api';
import { extractSolAddress } from '@/shared/ui/ClipboardBanner';

const OWN = /^\/?(token|wallet)\/[1-9A-HJ-NP-Za-km-z]{32,44}/;
const FOREIGN = /(dexscreener\.com|pump\.fun|birdeye\.so|solscan\.io|^solana:|\/(solana|coin|account|address)\/)/i;
const WALLET_HINT = /\/(wallet|account|profile|address)\//i;

// DEX and explorer links that open Mirra go to the coin or wallet page instead of "not found".
export async function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const ours = /usemirra\.xyz\/(wallet|token)\/([1-9A-HJ-NP-Za-km-z]{32,44})/.exec(path);
    if (ours) return `/${ours[1]}/${ours[2]}`;
    if (OWN.test(path) || !FOREIGN.test(path)) return path;
    const addr = extractSolAddress(path);
    if (!addr) return '/';
    if (WALLET_HINT.test(path)) return `/wallet/${addr}`;
    const r = await Promise.race([resolveAddress(addr), new Promise<null>((done) => setTimeout(() => done(null), 4000))]);
    if (r?.kind === 'wallet') return `/wallet/${addr}`;
    return `/token/${r?.address ?? addr}`;
  } catch {
    return '/';
  }
}
