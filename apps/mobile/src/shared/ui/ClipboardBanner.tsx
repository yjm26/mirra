import { useEffect, useState } from 'react';
import { AppState, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeOutUp, SlideInUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { ClipboardCheck, X } from 'lucide-react-native';
import { isSolAddress } from '@/features/tracker/copy';
import { openAddress } from '@/features/discover/openAddress';
import { openWallet } from '@/features/wallet-profile/open';
import { shortAddress } from '@/shared/lib/format';
import { storage } from '@/shared/lib/storage';
import { useSession } from '@/features/session/store';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Text } from './Text';

// Last address the banner offered, kept across launches so it shows once per copy.
const SEEN_KEY = 'mirra.clipboard.seen';

export function extractSolAddress(raw: string): string | null {
  const s = raw.trim();
  if (!s || s.length > 260) return null;
  if (isSolAddress(s)) return s;
  // Support solana:<address> URIs and explorer links (solscan, dexscreener, birdeye, pump.fun).
  const match = s.match(/(?:solana:|\/(?:token|account|address|coin|solana)\/)([1-9A-HJ-NP-Za-km-z]{32,44})/);
  if (match?.[1] && isSolAddress(match[1])) return match[1];
  // pump.fun/<mint> and other links with the address as a bare path segment.
  const seg = s.match(/\/([1-9A-HJ-NP-Za-km-z]{32,44})(?=[/?#]|$)/);
  if (seg?.[1] && isSolAddress(seg[1])) return seg[1];
  return null;
}

// What a copied link points at, when the link says so.
export function addressKind(raw: string): 'wallet' | 'token' | null {
  if (/\/(wallet|account|address)\//.test(raw)) return 'wallet';
  if (/\/(token|coin|solana)\/|pump\.fun\//.test(raw)) return 'token';
  return null;
}

// Smart Paste banner: detects a Solana address in the clipboard on app resume and offers 1-tap Token or Wallet inspect.
export function ClipboardBanner() {
  const insets = useSafeAreaInsets();
  const ready = useSession((s) => s.onboarded && !!s.walletAddress);
  const [detected, setDetected] = useState<string | null>(null);
  const [kind, setKind] = useState<'wallet' | 'token' | null>(null);

  useEffect(() => {
    // Wait until signed in, so it never covers the intro or connect screens.
    if (!ready) return;
    let active = true;
    const check = async () => {
      try {
        const text = await Clipboard.getStringAsync();
        if (!active || !text) return;
        const addr = extractSolAddress(text);
        if (addr && addr !== storage.getItem(SEEN_KEY)) {
          storage.setItem(SEEN_KEY, addr);
          setKind(addressKind(text));
          setDetected(addr);
        }
      } catch {
        // Clipboard permission denied or unavailable on web without gesture.
      }
    };

    if (Platform.OS !== 'web') {
      void check();
      const sub = AppState.addEventListener('change', (state) => {
        if (state === 'active') void check();
      });
      return () => {
        active = false;
        sub.remove();
      };
    }
    return () => {
      active = false;
    };
  }, [ready]);

  if (!detected) return null;

  const dismiss = () => setDetected(null);

  const inspectToken = () => {
    Haptics.selectionAsync().catch(() => {});
    const addr = detected;
    dismiss();
    void openAddress(addr);
  };

  const inspectWallet = () => {
    Haptics.selectionAsync().catch(() => {});
    const addr = detected;
    dismiss();
    openWallet(addr);
  };

  return (
    <Animated.View
      entering={SlideInUp.duration(240)}
      exiting={FadeOutUp.duration(180)}
      style={[styles.wrap, { top: insets.top + space[2] }]}
    >
      <View style={styles.bar}>
        <ClipboardCheck size={16} color={color.pnl.up} strokeWidth={2} />
        <View style={styles.mid}>
          <Text style={styles.label} numberOfLines={1}>
            Copied {shortAddress(detected)}
          </Text>
        </View>
        {kind !== 'wallet' ? (
          <Pressable onPress={inspectToken} style={styles.btnPrimary} accessibilityRole="button">
            <Text style={styles.btnPrimaryText}>Token</Text>
          </Pressable>
        ) : null}
        {kind !== 'token' ? (
          <Pressable onPress={inspectWallet} style={kind === 'wallet' ? styles.btnPrimary : styles.btnSec} accessibilityRole="button">
            <Text style={kind === 'wallet' ? styles.btnPrimaryText : styles.btnSecText}>Wallet</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={dismiss} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Dismiss">
          <X size={14} color={color.text.muted} strokeWidth={2} />
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: space[4], right: space[4], zIndex: 950 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingLeft: space[3] + 2,
    paddingRight: space[2],
    paddingVertical: space[2] + 2,
    borderRadius: radius.pill,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.strong,
    shadowColor: '#000',
    shadowOpacity: color.dark ? 0.35 : 0.1,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  mid: { flex: 1, minWidth: 0 },
  label: { fontFamily: fontFamily.medium, fontSize: 13, color: color.text.primary, fontVariant: ['tabular-nums'] },
  btnPrimary: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: color.accent.fill,
  },
  btnPrimaryText: { fontFamily: fontFamily.display, fontSize: 11, color: color.accent.on },
  btnSec: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: color.bg.raised,
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  btnSecText: { fontFamily: fontFamily.medium, fontSize: 11, color: color.text.primary },
  close: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
});
