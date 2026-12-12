import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import { formatSignedPct, formatSignedUsd, shortAddress } from '@/shared/lib/format';
import { color, space } from '@/shared/theme';
import { Avatar, Button, MirraMark, Sheet, Text, TokenBadge } from '@/shared/ui';
import { useShareCard, type ShareData } from '../store';

const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

// The PnL card as an image: share sheet on phones, a PNG download on web.
export function ShareCardSheet() {
  const { data: target, close } = useShareCard();
  const [data, setData] = useState<ShareData | null>(target);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const card = useRef<React.ComponentRef<typeof View>>(null);

  useEffect(() => {
    if (target) {
      setData(target);
      setNote(null);
    }
  }, [target]);

  async function share() {
    if (!card.current || !data) return;
    setBusy(true);
    setNote(null);
    try {
      if (Platform.OS === 'web') {
        const uri = await captureRef(card.current as never, { format: 'png', result: 'data-uri' });
        const a = document.createElement('a');
        a.href = uri;
        a.download = `mirra-pnl-${data.token?.symbol ?? 'wallet'}.png`;
        a.click();
      } else {
        const uri = await captureRef(card.current as never, { format: 'png', quality: 1, result: 'tmpfile' });
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share PnL card' });
      }
    } catch {
      setNote('Could not make the image. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const up = (data?.pnlUsd ?? 0) >= 0;

  return (
    <Sheet open={!!target} onClose={close} label="PnL card">
      {data ? (
        <View style={{ gap: space[4] }}>
          <View ref={card} collapsable={false} style={styles.card}>
            <View style={styles.top}>
              <View style={styles.brand}>
                <MirraMark size={20} />
                <Text variant="bodyStrong">mirra</Text>
              </View>
              <Text variant="caption" tone="muted">
                {today()}
              </Text>
            </View>

            <View style={styles.subject}>
              {data.token ? <TokenBadge symbol={data.token.symbol} imageUrl={data.token.imageUrl} size={44} /> : null}
              <Text variant="title">{data.token ? data.token.symbol : (data.title ?? 'PnL')}</Text>
            </View>

            <View style={{ gap: space[1] }}>
              <Text style={[styles.pnl, { color: up ? color.pnl.up : color.pnl.down }]}>{formatSignedUsd(data.pnlUsd)}</Text>
              {data.roi !== null ? (
                <Text variant="numberSm" tone={up ? 'up' : 'down'}>
                  {formatSignedPct(data.roi)}
                </Text>
              ) : null}
              <Text variant="caption" tone="muted">
                {data.sub}
              </Text>
            </View>

            <View style={styles.foot}>
              <Avatar seed={data.wallet} size={20} />
              <Text variant="caption" tone="secondary" style={{ flex: 1 }}>
                {shortAddress(data.wallet)}
              </Text>
              <Text variant="caption" tone="muted">
                Data by CoinGecko
              </Text>
            </View>
          </View>

          <Button label={Platform.OS === 'web' ? 'Save image' : 'Share'} loading={busy} full onPress={share} style={{ borderRadius: 0 }} />
          {note ? (
            <Text variant="caption" tone="down" style={{ textAlign: 'center' }}>
              {note}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  card: { aspectRatio: 4 / 5, padding: space[6], justifyContent: 'space-between', backgroundColor: color.bg.base },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  subject: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  pnl: { fontFamily: 'Switzer-Light', fontSize: 52, lineHeight: 58, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  foot: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
});
