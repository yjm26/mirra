import { ScrollView, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { formatUsd, shortAddress } from '@/shared/lib/format';
import { color, motion, screenTop, space, surface } from '@/shared/theme';
import { CoinGeckoCredit, Button, EmptyState, ErrorState, Header, PnlText, Skeleton, Tappable, Text, TokenBadge } from '@/shared/ui';
import { useTaggedHolders, useTokenInfo } from '../api';
import { HolderSummary, TagChip } from './HolderTags';
import { PriceChart } from './PriceChart';
import { SafetyCard } from './SafetyCard';
import { TRADE_BAR_SPACE, TradeBar } from './TradeBar';

function BackButton() {
  return (
    <Tappable style={styles.back} accessibilityRole="button" accessibilityLabel="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}>
      <ChevronLeft color={color.text.primary} size={22} strokeWidth={1.75} />
    </Tappable>
  );
}

const age = (ms: number) => {
  const h = (Date.now() - ms) / 3_600_000;
  return h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : h < 48 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`;
};

export function TokenScreen({ address }: { address: string }) {
  const insets = useSafeAreaInsets();
  const info = useTokenInfo(address);
  const holders = useTaggedHolders(address);
  const { followed, toggleFollow } = useSession();
  const t = info.data;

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
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + screenTop, paddingBottom: TRADE_BAR_SPACE + insets.bottom }]}>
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

        <PriceChart address={address} priceUsd={t?.priceUsd ?? null} />

        <View style={[surface.card, styles.stats]}>
          {[
            { label: 'Market cap', value: t?.fdvUsd },
            { label: 'Liquidity', value: t?.liquidityUsd },
            { label: 'Volume 24h', value: t?.volume24hUsd },
          ].map((s) => (
            <View key={s.label} style={styles.stat}>
              <Text variant="caption" tone="muted">
                {s.label}
              </Text>
              {t ? <Text variant="numberSm">{s.value != null ? formatUsd(s.value, true) : '—'}</Text> : <Skeleton width={56} height={16} />}
            </View>
          ))}
          <View style={styles.stat}>
            <Text variant="caption" tone="muted">
              Age
            </Text>
            {t ? <Text variant="numberSm">{t.poolCreatedAt ? age(t.poolCreatedAt) : '—'}</Text> : <Skeleton width={40} height={16} />}
          </View>
        </View>

        <View style={{ gap: space[3] }}>
          <Text variant="label" tone="muted">
            IS IT SAFE?
          </Text>
          <SafetyCard address={address} />
        </View>

        <View style={{ gap: space[3] }}>
          <Text variant="label" tone="muted">
            WHO HOLDS IT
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
            <EmptyState title="No holder data" body="CoinGecko has no holder list for this token yet." />
          ) : (
            <>
              <HolderSummary data={holders.data} />
              <View style={{ gap: 2 }}>
                {holders.data.holders.map((h, i) => {
                  const pnl = h.realizedPnlUsd === null ? null : h.realizedPnlUsd + (h.unrealizedPnlUsd ?? 0);
                  const isPool = h.tags.some((x) => x.id === 'pool');
                  const isFollowed = followed.includes(h.address);
                  return (
                    <Animated.View key={h.address} entering={motion.enterUp(Math.min(i, 8))} style={styles.holder}>
                      <Tappable
                        style={styles.holderMain}
                        hoverColor={color.bg.raised}
                        disabled={isPool}
                        accessibilityRole="link"
                        accessibilityLabel={`Open wallet ${h.label ?? h.address}`}
                        onPress={() => router.push({ pathname: '/wallet/[address]', params: { address: h.address } })}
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
                        <Tappable
                          style={styles.follow}
                          hoverColor={color.bg.raised}
                          accessibilityRole="button"
                          accessibilityState={{ selected: isFollowed }}
                          accessibilityLabel={isFollowed ? 'Unfollow' : 'Follow'}
                          onPress={() => toggleFollow(h.address)}
                        >
                          <Text variant="caption" tone={isFollowed ? 'muted' : 'primary'} style={{ fontWeight: '600' }}>
                            {isFollowed ? 'Following' : 'Follow'}
                          </Text>
                        </Tappable>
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.base },
  content: { paddingHorizontal: space[5], gap: space[5] },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginLeft: -space[2] },
  ident: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, backgroundColor: color.bg.base },
  stat: { flexBasis: '48%', flexGrow: 1, gap: 2, padding: space[3], backgroundColor: color.bg.surface },
  holder: { flexDirection: 'row', backgroundColor: color.bg.surface },
  holderMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3] },
  tags: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' },
  follow: { justifyContent: 'center', paddingHorizontal: space[4], borderLeftWidth: 2, borderLeftColor: color.bg.base },
});
