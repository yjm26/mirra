import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useWalletProfile } from '@/features/wallet-profile/api';
import { formatSignedPct, formatSignedUsd, shortAddress } from '@/shared/lib/format';
import { storage } from '@/shared/lib/storage';
import { color, space } from '@/shared/theme';
import { Button, Segmented, Sheet, Text, toast } from '@/shared/ui';
import { useWalletToken } from '../api';
import { useShareCard, type ShareData } from '../store';
import { ProfileShareCard, TradeShareCard, WalletShareCard, type CardTone } from './ShareCards';

const TONE_KEY = 'mirra-share-tone';
const TONE_OPTIONS = [
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
] as const;
const savedTone = (): CardTone => {
  const v = storage.getItem(TONE_KEY);
  return v === 'white' || v === 'black' ? v : color.dark ? 'black' : 'white';
};

// Share a trade's PnL card or a wallet's profile card as a PNG: share sheet on phones, download on web.
export function ShareCardSheet() {
  const { data: target, at, close } = useShareCard();
  // Keep the last card while the sheet slides away.
  const [data, setData] = useState<ShareData | null>(target);
  if (target && target !== data) setData(target);
  const [tone, setTone] = useState<CardTone>(savedTone);
  const [busy, setBusy] = useState(false);
  const card = useRef<React.ComponentRef<typeof View>>(null);

  const pickTone = (t: CardTone) => {
    setTone(t);
    storage.setItem(TONE_KEY, t);
  };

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
      toast.error('Could not make the image', 'Try again');
    } finally {
      setBusy(false);
    }
  }

  async function copyText() {
    if (!data) return;
    Haptics.selectionAsync().catch(() => {});
    const what = data.token ? `$${data.token.symbol}` : (data.title ?? shortAddress(data.wallet));
    if (data.kind === 'wallet') {
      await Clipboard.setStringAsync(`${what} on Mirra: https://usemirra.xyz/wallet/${data.wallet}`).catch(() => {});
      return toast.ok('Link copied');
    }
    const roi = data.roi !== null ? ` (${formatSignedPct(data.roi)})` : '';
    await Clipboard.setStringAsync(`${what}: ${formatSignedUsd(data.pnlUsd)}${roi} · ${data.sub} · tracked on Mirra`).catch(() => {});
    toast.ok('Copied');
  }

  return (
    <Sheet open={!!target} onClose={close} label="Share card">
      {data ? (
        <View style={{ gap: space[4] }}>
          <View style={{ alignSelf: 'center' }}>
            <Segmented value={tone} options={TONE_OPTIONS} onChange={pickTone} />
          </View>
          <View ref={card} collapsable={false}>
            {data.token ? (
              <TradeCard data={data} tokenAddress={data.token.address} tone={tone} at={at} />
            ) : data.kind === 'wallet' ? (
              <WalletCard data={data} tone={tone} at={at} />
            ) : (
              <ProfileCard data={data} tone={tone} at={at} />
            )}
          </View>
          <View style={styles.actions}>
            <Button label={data.kind === 'wallet' ? 'Copy link' : 'Copy'} variant="secondary" onPress={copyText} style={{ flex: 1 }} />
            <Button label={Platform.OS === 'web' ? 'Save PNG' : 'Share card'} loading={busy} onPress={shareImage} style={{ flex: 2 }} />
          </View>
        </View>
      ) : null}
    </Sheet>
  );
}

function TradeCard({ data, tokenAddress, tone, at }: { data: ShareData; tokenAddress: string; tone: CardTone; at: number }) {
  const q = useWalletToken(data.wallet, tokenAddress);
  if (!q.data?.position) return <Placeholder failed={q.isError || (!!q.data && !q.data.position)} />;
  return <TradeShareCard wallet={data.wallet} d={q.data} tone={tone} at={at} />;
}

function ProfileCard({ data, tone, at }: { data: ShareData; tone: CardTone; at: number }) {
  const q = useWalletProfile(data.wallet);
  if (!q.data) return <Placeholder failed={q.isError} />;
  return <ProfileShareCard wallet={data.wallet} title={data.title} profile={q.data} range={data.range ?? '7d'} tone={tone} at={at} />;
}

function WalletCard({ data, tone, at }: { data: ShareData; tone: CardTone; at: number }) {
  const q = useWalletProfile(data.wallet);
  if (!q.data) return <Placeholder failed={q.isError} />;
  return <WalletShareCard wallet={data.wallet} title={data.title} profile={q.data} tone={tone} at={at} />;
}

function Placeholder({ failed }: { failed: boolean }) {
  return (
    <View style={styles.placeholder}>
      <Text variant="caption" tone="muted">
        {failed ? 'Could not load this card' : 'Loading…'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: { width: '100%', aspectRatio: 4 / 5, borderRadius: 28, backgroundColor: color.bg.raised, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: space[2] },
});
