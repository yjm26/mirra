import { StyleSheet, View } from 'react-native';
import { evaluateSafety, type SafetyLevel } from '@mirra/core';
import { formatCount, formatUsd } from '@/shared/lib/format';
import { color, space } from '@/shared/theme';
import { ErrorState, Skeleton, Text } from '@/shared/ui';
import { useTokenSafety, type SafetyFacts } from '../api';

const HEADLINE: Record<SafetyLevel, string> = { safe: 'No red flags', caution: 'Be careful', danger: 'High risk' };

export function safetyOf(f: SafetyFacts) {
  return evaluateSafety({
    mintAuthority: f.mintAuthority,
    freezeAuthority: f.freezeAuthority,
    top10HolderPct: Math.min(100, f.top10HolderPct),
    liquidityUsd: f.liquidityUsd,
    poolAgeHours: f.poolAgeHours,
    gtScore: f.gtScore,
    devHoldingPct: f.devHoldingPct,
    launchCrowdPct: f.launchCrowdPct,
    sellerRatioH1: f.sellerRatioH1,
  });
}

const age = (h: number) => (h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : h < 48 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`);

type Market = { fdvUsd: number | null; volume24hUsd: number | null; capIsFdv?: boolean } | undefined;

// Analytics: a safety verdict with its reasons, then the numbers behind it in one table.
export function SafetyCard({ address, market }: { address: string; market: Market }) {
  const q = useTokenSafety(address);
  if (q.isPending) return <Skeleton height={120} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const f = q.data;
  const s = safetyOf(f);
  const facts: { label: string; value: string; bad?: boolean }[] = [
    { label: market?.capIsFdv ? 'FDV' : 'Market cap', value: market?.fdvUsd != null ? formatUsd(market.fdvUsd, true) : '—' },
    { label: 'Liquidity', value: formatUsd(f.liquidityUsd, true), bad: f.liquidityUsd < 100_000 },
    { label: 'Volume 24h', value: market?.volume24hUsd != null ? formatUsd(market.volume24hUsd, true) : '—' },
    { label: 'Age', value: age(f.poolAgeHours), bad: f.poolAgeHours < 24 },
    { label: 'Holders', value: f.holdersCount !== null ? formatCount(f.holdersCount) : '—' },
    { label: 'Top 10 hold', value: `${f.top10HolderPct.toFixed(1)}%`, bad: f.top10HolderPct > 35 },
    { label: 'Creator holds', value: f.devHoldingPct !== null ? `${f.devHoldingPct.toFixed(1)}%` : '—', bad: (f.devHoldingPct ?? 0) > 5 },
    { label: 'Buys / sells 1h', value: f.buyersH1 !== null && f.sellersH1 !== null ? `${formatCount(f.buyersH1)} / ${formatCount(f.sellersH1)}` : '—', bad: (f.sellerRatioH1 ?? 0) > 1.5 },
    { label: 'Authority', value: f.mintAuthority && f.freezeAuthority ? 'Mint + freeze live' : f.mintAuthority ? 'Mint live' : f.freezeAuthority ? 'Freeze live' : 'Revoked', bad: f.mintAuthority || f.freezeAuthority },
    { label: 'GT score', value: f.gtScore !== null ? `${Math.round(f.gtScore)}${f.verified ? ' · verified' : ''}` : '—' },
  ];

  return (
    <View style={{ gap: space[3] }} accessibilityLabel={`Safety: ${HEADLINE[s.level]}`}>
      <View style={{ gap: 4 }}>
        <View style={styles.head}>
          <View style={[styles.dot, { backgroundColor: color.safety[s.level] }]} />
          <Text variant="bodyStrong">{HEADLINE[s.level]}</Text>
        </View>
        {s.reasons.length ? (
          <Text variant="caption" tone="muted">
            {s.reasons.join(' · ')}
          </Text>
        ) : null}
      </View>
      <View style={styles.grid}>
        {facts.map((x, i) => (
          <View key={x.label} style={[styles.fact, i % 2 ? styles.right : null]}>
            <Text variant="caption" tone="muted">
              {x.label}
            </Text>
            <Text variant="numberSm" tone={x.bad ? 'down' : 'primary'} numberOfLines={1}>
              {x.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: color.border.hairline },
  right: { paddingRight: 0, paddingLeft: space[3] },
  fact: { width: '50%', flexDirection: 'row', justifyContent: 'space-between', gap: space[2], paddingVertical: space[2], paddingRight: space[3], borderBottomWidth: 1, borderBottomColor: color.border.hairline },
});
