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

// Safety in plain words: a verdict, why, then the facts behind it.
export function SafetyCard({ address }: { address: string }) {
  const q = useTokenSafety(address);
  if (q.isPending) return <Skeleton height={220} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const f = q.data;
  const s = safetyOf(f);
  const facts: { label: string; value: string; bad?: boolean }[] = [
    { label: 'Mint authority', value: f.mintAuthority ? 'Live' : 'Revoked', bad: f.mintAuthority },
    { label: 'Freeze authority', value: f.freezeAuthority ? 'Live' : 'Revoked', bad: f.freezeAuthority },
    { label: 'Top 10 hold', value: `${f.top10HolderPct.toFixed(1)}%`, bad: f.top10HolderPct > 35 },
    { label: 'Creator holds', value: f.devHoldingPct !== null ? `${f.devHoldingPct.toFixed(1)}%` : '—', bad: (f.devHoldingPct ?? 0) > 5 },
    { label: 'Holders', value: f.holdersCount !== null ? formatCount(f.holdersCount) : '—' },
    { label: 'Liquidity', value: formatUsd(f.liquidityUsd, true), bad: f.liquidityUsd < 100_000 },
    { label: 'Pool age', value: age(f.poolAgeHours), bad: f.poolAgeHours < 24 },
    { label: 'Buyers / sellers 1h', value: f.buyersH1 !== null && f.sellersH1 !== null ? `${formatCount(f.buyersH1)} / ${formatCount(f.sellersH1)}` : '—', bad: (f.sellerRatioH1 ?? 0) > 1.5 },
  ];

  return (
    <View style={styles.card} accessibilityLabel={`Safety: ${HEADLINE[s.level]}`}>
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: color.safety[s.level] }]} />
        <Text variant="bodyStrong" style={{ flex: 1 }}>
          {HEADLINE[s.level]}
        </Text>
        {f.gtScore !== null ? (
          <Text variant="caption" tone="muted">
            GT score {Math.round(f.gtScore)}
            {f.verified ? ' · verified' : ''}
          </Text>
        ) : null}
      </View>
      {s.reasons.length > 0 ? (
        <View style={styles.reasons}>
          {s.reasons.map((r) => (
            <Text key={r} variant="caption" tone="secondary">
              · {r}
            </Text>
          ))}
        </View>
      ) : null}
      <View style={styles.grid}>
        {facts.map((x) => (
          <View key={x.label} style={styles.fact}>
            <Text variant="caption" tone="muted">
              {x.label}
            </Text>
            <Text variant="numberSm" tone={x.bad ? 'down' : 'primary'}>
              {x.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: color.bg.surface },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[2], padding: space[4] },
  dot: { width: 10, height: 10, borderRadius: 5 },
  reasons: { gap: 4, paddingHorizontal: space[4], paddingBottom: space[3] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2, backgroundColor: color.bg.base, paddingTop: 2 },
  fact: { flexBasis: '48%', flexGrow: 1, gap: 2, padding: space[3], backgroundColor: color.bg.surface },
});
