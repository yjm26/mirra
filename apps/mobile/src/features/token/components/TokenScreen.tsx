import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { ArrowUpRight, Bell, ChevronLeft, Globe, Send, Star } from 'lucide-react-native';
import { TrackButton, useSession } from '@/features/session';
import { shortAddress } from '@/shared/lib/format';
import { color, motion, screenTop, space, radius } from '@/shared/theme';
import { CoinGeckoCredit, Button, EmptyState, ErrorState, Header, PnlText, Segmented, Skeleton, Tappable, Text, TokenBadge, usePullRefresh } from '@/shared/ui';
import { useTaggedHolders, useTokenInfo, useTokenSocials } from '../api';
import { HolderNote, TagChip } from './HolderTags';
import { PriceChart } from './PriceChart';
import { PriceAlertSheet } from './PriceAlertSheet';
import { ConfluenceStrip } from './ConfluenceStrip';
import { SafetyCard } from './SafetyCard';
import { TRADE_BAR_SPACE, TradeBar } from './TradeBar';
import { openWallet } from '@/features/wallet-profile/open';

function BackButton() {
  return (
    <Tappable style={styles.back} accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}>
      <ChevronLeft color={color.text.primary} size={22} strokeWidth={1.75} />
    </Tappable>
  );
}


type Group = 'top10' | 'snipers' | 'insiders' | 'early';
const TAG = { snipers: 'sniper', insiders: 'insider', early: 'early' } as const;
const GROUP_NAMES: Record<Group, string> = { top10: 'holders', snipers: 'snipers', insiders: 'insiders', early: 'early buyers' };
// Each tab carries its share of supply, so the numbers stay visible without a summary row.
// Sniper/insider require the launch-block read; Early comes from CoinGecko avg buy price so it is always known.
const fmtShare = (v: number) => (v > 0 && v < 1 ? `${v.toFixed(1)}%` : `${v.toFixed(0)}%`);
const groupOptions = (s: { top10Pct: number; sniperPct: number; insiderPct: number; earlyPct: number }, launch: boolean) => {
  const launchPct = (v: number) => (launch || v > 0 ? fmtShare(v) : '—');
  return [
    { value: 'top10', label: `Top 10 ${fmtShare(s.top10Pct)}` },
    { value: 'snipers', label: `Snipers ${launchPct(s.sniperPct)}` },
    { value: 'insiders', label: `Insiders ${launchPct(s.insiderPct)}` },
    { value: 'early', label: `Early ${fmtShare(s.earlyPct)}` },
  ] as const satisfies readonly { value: Group; label: string }[];
};

export function TokenScreen({ address }: { address: string }) {
  const insets = useSafeAreaInsets();
  const info = useTokenInfo(address);
  const holders = useTaggedHolders(address);
  const socials = useTokenSocials(address);
  const refresh = usePullRefresh([['token', address]]);
  const t = info.data;
  const starred = useSession((s) => (s.watchlist ?? []).some((x) => x.address === address));
  const hasAlert = useSession((s) => (s.priceAlerts ?? []).some((a) => a.mint === address && !a.triggered));
  const toggleWatch = useSession((s) => s.toggleWatch);
  const [group, setGroup] = useState<Group>('top10');
  const [alertOpen, setAlertOpen] = useState(false);
  const list = holders.data?.holders ?? [];
  const shown = group === 'top10' ? list.slice(0, 10) : list.filter((h) => h.tags.some((x) => x.id === TAG[group]));

  if (info.isError) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top + screenTop, paddingHorizontal: space[5] }]}>
        <Header title="Token" back />
        <ErrorState error={info.error} onRetry={() => info.refetch()} />
        <Button label="Back to Discover" variant="secondary" onPress={() => router.replace('/discover')} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView refreshControl={refresh} contentContainerStyle={[styles.content, { paddingTop: insets.top + screenTop, paddingBottom: TRADE_BAR_SPACE + insets.bottom }]}>
        {t ? (
          <Animated.View entering={motion.fadeIn} style={styles.ident}>
            <BackButton />
            <TokenBadge symbol={t.token.symbol} imageUrl={t.token.imageUrl} size={48} />
            <View style={{ flex: 1 }}>
              <Text variant="title" numberOfLines={1}>
                {t.token.symbol}
              </Text>
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {t.token.name} · {shortAddress(address)}
              </Text>
            </View>
            <Tappable
              style={styles.starBtn}
              hoverColor={color.bg.raised}
              accessibilityRole="button"
              accessibilityLabel={`Set price alert for ${t.token.symbol}`}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setAlertOpen(true);
              }}
            >
              <Bell
                size={17}
                color={hasAlert ? color.text.primary : color.text.secondary}
                fill={hasAlert ? color.text.primary : 'none'}
                strokeWidth={2}
              />
            </Tappable>
            <Tappable
              style={styles.starBtn}
              hoverColor={color.bg.raised}
              accessibilityRole="button"
              accessibilityState={{ selected: starred }}
              accessibilityLabel={starred ? `Unstar ${t.token.symbol}` : `Star ${t.token.symbol}`}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                toggleWatch(t.token);
              }}
            >
              <Star
                size={18}
                color={starred ? color.text.primary : color.text.secondary}
                fill={starred ? color.text.primary : 'none'}
                strokeWidth={2}
              />
            </Tappable>
          </Animated.View>
        ) : (
          <View style={styles.ident}>
            <BackButton />
            <Skeleton width={48} height={48} />
            <View style={{ gap: 6 }}>
              <Skeleton width={90} height={20} />
              <Skeleton width={160} height={12} />
            </View>
          </View>
        )}

        <View style={styles.socialsRow}>
          {socials.data?.website ? (
            <Pressable style={styles.socialPill} onPress={() => void Linking.openURL(socials.data!.website!).catch(() => {})}>
              <Globe size={13} color={color.text.secondary} strokeWidth={2} />
              <Text variant="caption" tone="secondary">
                Website
              </Text>
            </Pressable>
          ) : null}
          {socials.data?.twitter ? (
            <Pressable style={styles.socialPill} onPress={() => void Linking.openURL(socials.data!.twitter!).catch(() => {})}>
              <Text variant="caption" tone="secondary" style={{ fontWeight: '700' }}>
                𝕏
              </Text>
              <Text variant="caption" tone="secondary">
                X
              </Text>
            </Pressable>
          ) : null}
          {socials.data?.telegram ? (
            <Pressable style={styles.socialPill} onPress={() => void Linking.openURL(socials.data!.telegram!).catch(() => {})}>
              <Send size={12} color={color.text.secondary} strokeWidth={2} />
              <Text variant="caption" tone="secondary">
                Telegram
              </Text>
            </Pressable>
          ) : null}
          <Pressable style={styles.socialPill} onPress={() => void WebBrowser.openBrowserAsync(`https://solscan.io/token/${address}`).catch(() => {})}>
            <Text variant="caption" tone="secondary">
              Solscan
            </Text>
            <ArrowUpRight size={12} color={color.text.secondary} strokeWidth={2} />
          </Pressable>
        </View>

        <PriceChart address={address} priceUsd={t?.priceUsd ?? null} />

        <ConfluenceStrip address={address} symbol={t?.token.symbol} />

        <View style={{ gap: space[3] }}>
          <Text variant="label" tone="muted">
            ANALYTICS
          </Text>
          <SafetyCard address={address} market={t} />
        </View>

        <View style={{ gap: space[3] }}>
          <Text variant="label" tone="muted">
            HOLDERS
          </Text>
          {holders.isPending ? (
            <View style={{ gap: 2 }}>
              <Skeleton height={64} />
              {Array.from({ length: 5 }, (_, i) => (
                <Skeleton key={i} height={60} />
              ))}
            </View>
          ) : holders.isError ? (
            <ErrorState error={holders.error} onRetry={() => holders.refetch()} />
          ) : holders.data.holders.length === 0 ? (
            <EmptyState title="No holder data" body="No holder data yet." />
          ) : (
            <>
              <Segmented value={group} options={groupOptions(holders.data.summary, !!holders.data.launch)} onChange={setGroup} scrollable />
              <HolderNote data={holders.data} />
              <View style={styles.holders}>
                {shown.length === 0 ? (
                  <Text tone="muted" style={{ padding: space[3] }}>
                    No {GROUP_NAMES[group]} among the top 20 holders.
                  </Text>
                ) : null}
                {shown.map((h, i) => {
                  const pnl = h.realizedPnlUsd === null ? null : h.realizedPnlUsd + (h.unrealizedPnlUsd ?? 0);
                  const isPool = h.tags.some((x) => x.id === 'pool');
                  return (
                    <Animated.View key={h.address} entering={motion.enterUp(Math.min(i, 8))} style={[styles.holder, i > 0 && styles.holderLine]}>
                      <Tappable
                        style={styles.holderMain}
                        hoverColor={color.bg.raised}
                        disabled={isPool}
                        accessibilityRole="link"
                        accessibilityLabel={`Open wallet ${h.label ?? h.address}`}
                        onPress={() => openWallet(h.address)}
                      >
                        <Text variant="numberSm" tone="muted" style={{ width: 20 }}>
                          {h.rank}
                        </Text>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text variant="bodyStrong" numberOfLines={1}>
                            {h.label ?? shortAddress(h.address)}
                          </Text>
                          <View style={styles.tags}>
                            <Text variant="caption" tone="muted">
                              {h.percentage.toFixed(2)}%
                            </Text>
                            {h.tags.map((tag) => (
                              <TagChip key={tag.id} tag={tag} />
                            ))}
                          </View>
                        </View>
                        {pnl !== null && !isPool ? <PnlText variant="numberSm" value={pnl} compact /> : null}
                      </Tappable>
                      {isPool ? null : (
                        <View style={styles.follow}>
                          <TrackButton address={h.address} />
                        </View>
                      )}
                    </Animated.View>
                  );
                })}
              </View>
            </>
          )}
        </View>
        <CoinGeckoCredit />
      </ScrollView>
      {t ? <TradeBar token={t.token} priceUsd={t.priceUsd} /> : null}
      {t ? <PriceAlertSheet open={alertOpen} onClose={() => setAlertOpen(false)} token={t.token} priceUsd={t.priceUsd} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.base },
  content: { paddingHorizontal: space[5], gap: space[5] },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -space[2] },
  starBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ident: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  socialsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2], marginTop: -space[2] },
  socialPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  holders: { backgroundColor: color.bg.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border.hairline, overflow: 'hidden' },
  holder: { flexDirection: 'row' },
  holderLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border.hairline },
  holderMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3] },
  tags: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' },
  follow: { justifyContent: 'center', paddingRight: space[3] },
});
