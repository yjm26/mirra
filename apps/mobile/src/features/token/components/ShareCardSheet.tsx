import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import Svg, { Defs, Line, RadialGradient, Rect, Stop } from 'react-native-svg';
import { formatSignedPct, formatSignedUsd, shortAddress } from '@/shared/lib/format';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Avatar, Button, MirraMark, Sheet, Text, TokenBadge, toast } from '@/shared/ui';
import { useShareCard, type ShareData } from '../store';

const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

// Branded Mirra PnL / Trader Share Card: exportable PNG on web, native share sheet on Seeker/Android.
export function ShareCardSheet() {
  const { data: target, close } = useShareCard();
  const [data, setData] = useState<ShareData | null>(target);
  const [busy, setBusy] = useState(false);
  const card = useRef<React.ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (target) setData(target);
  }, [target]);

  async function shareImage() {
    if (!card.current || !data) return;
    setBusy(true);
    Haptics.selectionAsync().catch(() => {});
    try {
      if (Platform.OS === 'web') {
        const uri = await captureRef(card.current as never, { format: 'png', result: 'data-uri' });
        const a = document.createElement('a');
        a.href = uri;
        a.download = `mirra-${data.token?.symbol ?? shortAddress(data.wallet)}.png`;
        a.click();
        toast.ok('Card saved', 'PNG downloaded');
      } else {
        const uri = await captureRef(card.current as never, { format: 'png', quality: 1, result: 'tmpfile' });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share Mirra card' });
      }
    } catch {
      toast.error('Could not render image', 'Try again');
    } finally {
      setBusy(false);
    }
  }

  async function copyText() {
    if (!data) return;
    Haptics.selectionAsync().catch(() => {});
    const who = data.title ?? shortAddress(data.wallet);
    const what = data.token ? `$${data.token.symbol}` : who;
    const roi = data.roi !== null ? ` (${formatSignedPct(data.roi)})` : '';
    const line = `${what}: ${formatSignedUsd(data.pnlUsd)}${roi} · ${data.sub} — tracked on Mirra`;
    await Clipboard.setStringAsync(line).catch(() => {});
    toast.ok('Copied to clipboard');
  }

  const up = (data?.pnlUsd ?? 0) >= 0;
  const glow = up ? '#1CD468' : '#F04752';

  return (
    <Sheet open={!!target} onClose={close} label="Share card">
      {data ? (
        <View style={{ gap: space[4] }}>
          {/* Branded Exportable Card */}
          <View ref={card} collapsable={false} style={styles.card}>
            {/* Architectural dark backdrop with subtle radial aura + mirror grid */}
            <Svg style={StyleSheet.absoluteFill} viewBox="0 0 360 420" preserveAspectRatio="none" pointerEvents="none">
              <Defs>
                <RadialGradient id="aura" cx="78%" cy="22%" r="65%">
                  <Stop offset="0%" stopColor={glow} stopOpacity="0.22" />
                  <Stop offset="55%" stopColor={glow} stopOpacity="0.05" />
                  <Stop offset="100%" stopColor="#08090C" stopOpacity="0" />
                </RadialGradient>
                <RadialGradient id="aura2" cx="15%" cy="88%" r="55%">
                  <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
                  <Stop offset="100%" stopColor="#08090C" stopOpacity="0" />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="360" height="420" fill="#08090C" />
              <Rect x="0" y="0" width="360" height="420" fill="url(#aura)" />
              <Rect x="0" y="0" width="360" height="420" fill="url(#aura2)" />
              {/* Subtle vertical & horizontal architectural guide lines */}
              <Line x1="0" y1="76" x2="360" y2="76" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <Line x1="0" y1="348" x2="360" y2="348" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
              <Line x1="180" y1="0" x2="180" y2="420" stroke="rgba(255,255,255,0.03)" strokeWidth="1" />
            </Svg>

            {/* Top brand bar */}
            <View style={styles.top}>
              <View style={styles.brand}>
                <MirraMark size={20} fill="#F5F6F8" />
                <Text style={styles.wordmark}>MIRRA</Text>
              </View>
              <View style={styles.chainPill}>
                <Text style={styles.chainText}>SOLANA · {today().toUpperCase()}</Text>
              </View>
            </View>

            {/* Center subject + huge PnL figure */}
            <View style={styles.center}>
              <View style={styles.subject}>
                {data.token ? (
                  <TokenBadge symbol={data.token.symbol} imageUrl={data.token.imageUrl} size={42} />
                ) : (
                  <Avatar seed={data.wallet} size={42} />
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.subjectTitle} numberOfLines={1}>
                    {data.token ? `$${data.token.symbol}` : (data.title ?? shortAddress(data.wallet))}
                  </Text>
                  <Text style={styles.subjectSub} numberOfLines={1}>
                    {data.sub}
                  </Text>
                </View>
              </View>

              <View style={styles.pnlBlock}>
                <Text
                  style={[styles.pnl, { color: up ? '#1CD468' : '#F04752' }]}
                  adjustsFontSizeToFit
                  numberOfLines={1}
                >
                  {formatSignedUsd(data.pnlUsd)}
                </Text>
                {data.roi !== null ? (
                  <View style={[styles.roiPill, { borderColor: up ? 'rgba(28,212,104,0.3)' : 'rgba(240,71,82,0.3)' }]}>
                    <Text style={[styles.roiText, { color: up ? '#1CD468' : '#F04752' }]}>
                      {formatSignedPct(data.roi)} ROI
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {/* Footer */}
            <View style={styles.foot}>
              <View style={styles.footWallet}>
                <Avatar seed={data.wallet} size={18} />
                <Text style={styles.footAddr}>{shortAddress(data.wallet)}</Text>
              </View>
              <Text style={styles.footCredit}>Data by CoinGecko</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <Button label="Copy" variant="secondary" onPress={copyText} style={{ flex: 1 }} />
            <Button
              label={Platform.OS === 'web' ? 'Save PNG' : 'Share card'}
              loading={busy}
              onPress={shareImage}
              style={{ flex: 2 }}
            />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: {
    aspectRatio: 6 / 7,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    padding: space[5],
    justifyContent: 'space-between',
    backgroundColor: '#08090C',
  },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wordmark: { fontFamily: fontFamily.display, fontSize: 13, letterSpacing: 2, color: '#F5F6F8' },
  chainPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  chainText: { fontFamily: fontFamily.medium, fontSize: 10, letterSpacing: 0.6, color: '#8C92A0' },

  center: { gap: space[5], paddingVertical: space[2] },
  subject: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  subjectTitle: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 24, letterSpacing: -0.4, color: '#F5F6F8' },
  subjectSub: { fontFamily: fontFamily.regular, fontSize: 13, color: '#8C92A0' },

  pnlBlock: { gap: space[2], alignItems: 'flex-start' },
  pnl: {
    fontFamily: fontFamily.display,
    fontSize: 46,
    lineHeight: 52,
    letterSpacing: -1.8,
    fontVariant: ['tabular-nums'],
  },
  roiPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  roiText: { fontFamily: fontFamily.display, fontSize: 13, fontVariant: ['tabular-nums'] },

  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space[2] },
  footWallet: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  footAddr: { fontFamily: fontFamily.medium, fontSize: 12, color: '#B0B5BF', fontVariant: ['tabular-nums'] },
  footCredit: { fontFamily: fontFamily.regular, fontSize: 11, color: '#717784' },
  actions: { flexDirection: 'row', gap: space[2] },
});
