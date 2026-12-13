import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { SlidersHorizontal } from 'lucide-react-native';
import { evaluateSafety, type SafetyLevel } from '@mirra/core';
import { SAFETY_PRESETS, useSession, type SafetyPrefs } from '@/features/session';
import { formatCount, formatPct, formatUsd } from '@/shared/lib/format';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Button, ErrorState, Sheet, Skeleton, Text } from '@/shared/ui';
import { useTokenSafety, type SafetyFacts } from '../api';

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

type CheckState = 'pass' | 'fail' | 'off';

function presetOfPrefs(p: SafetyPrefs): keyof typeof SAFETY_PRESETS | null {
  for (const k of ['trench', 'balanced', 'strict'] as const) {
    const ref = SAFETY_PRESETS[k];
    if (
      p.minLiqUsd === ref.minLiqUsd &&
      p.minAgeHours === ref.minAgeHours &&
      p.maxTop10Pct === ref.maxTop10Pct &&
      p.maxDevPct === ref.maxDevPct &&
      p.requireRevoked === ref.requireRevoked &&
      p.checkSellPressure === ref.checkSellPressure &&
      p.minGtScore === ref.minGtScore
    ) {
      return k;
    }
  }
  return null;
}

const age = (h: number) => (h < 1 ? `${Math.max(1, Math.round(h * 60))}m` : h < 48 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`);

type Market = { fdvUsd: number | null; volume24hUsd: number | null; capIsFdv?: boolean } | undefined;

// User-configurable Decision Engine: evaluates CoinGecko on-chain facts against the user's own rules.
export function SafetyCard({ address, market }: { address: string; market: Market }) {
  const q = useTokenSafety(address);
  const prefs = useSession((s) => s.safetyPrefs ?? SAFETY_PRESETS.balanced);
  const setPrefs = useSession((s) => s.setSafetyPrefs);
  const [editing, setEditing] = useState(false);

  if (q.isPending) return <Skeleton height={150} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;

  const f = q.data;
  const liqState: CheckState = prefs.minLiqUsd === null ? 'off' : f.liquidityUsd >= prefs.minLiqUsd ? 'pass' : 'fail';
  const ageState: CheckState = prefs.minAgeHours === null ? 'off' : f.poolAgeHours >= prefs.minAgeHours ? 'pass' : 'fail';
  const top10State: CheckState = prefs.maxTop10Pct === null ? 'off' : f.top10HolderPct <= prefs.maxTop10Pct ? 'pass' : 'fail';
  const devState: CheckState =
    prefs.maxDevPct === null || f.devHoldingPct === null ? 'off' : f.devHoldingPct <= prefs.maxDevPct ? 'pass' : 'fail';
  const sellState: CheckState =
    !prefs.checkSellPressure || f.sellerRatioH1 === null ? 'off' : f.sellerRatioH1 <= 1.5 ? 'pass' : 'fail';
  const authBad = f.mintAuthority || f.freezeAuthority;
  const authState: CheckState = !prefs.requireRevoked ? 'off' : authBad ? 'fail' : 'pass';
  const gtState: CheckState =
    prefs.minGtScore === null || f.gtScore === null ? 'off' : f.gtScore >= prefs.minGtScore ? 'pass' : 'fail';

  const checks = [
    { state: liqState, failMsg: `Liq under ${formatUsd(prefs.minLiqUsd ?? 0, true)}` },
    { state: ageState, failMsg: `Age under ${prefs.minAgeHours}h` },
    { state: top10State, failMsg: `Top 10 over ${prefs.maxTop10Pct}%` },
    { state: devState, failMsg: `Creator over ${prefs.maxDevPct}%` },
    { state: sellState, failMsg: 'Heavy sell pressure' },
    { state: authState, failMsg: 'Mint/freeze live' },
    { state: gtState, failMsg: `GT score under ${prefs.minGtScore}` },
  ].filter((c) => c.state !== 'off');

  const passed = checks.filter((c) => c.state === 'pass').length;
  const failed = checks.filter((c) => c.state === 'fail');
  const level: SafetyLevel = failed.length === 0 ? 'safe' : failed.length === 1 && authState !== 'fail' ? 'caution' : 'danger';
  const verdict =
    checks.length === 0
      ? 'No rules active'
      : failed.length === 0
        ? `Passes all ${passed} rules`
        : `${passed}/${checks.length} rules passed`;

  const growth = f.holdersChange24hPct ?? null;
  const facts: { label: string; value: string; state: CheckState }[] = [
    { label: market?.capIsFdv ? 'FDV' : 'Market cap', value: market?.fdvUsd != null ? formatUsd(market.fdvUsd, true) : '—', state: 'off' },
    { label: 'Liquidity', value: formatUsd(f.liquidityUsd, true), state: liqState },
    { label: 'Volume 24h', value: market?.volume24hUsd != null ? formatUsd(market.volume24hUsd, true) : '—', state: 'off' },
    { label: 'Age', value: age(f.poolAgeHours), state: ageState },
    { label: 'Holders', value: f.holdersCount !== null ? `${formatCount(f.holdersCount)}${growth !== null ? ` · ${growth >= 0 ? '+' : '−'}${formatPct(Math.abs(growth), Math.abs(growth) < 0.1 ? 1 : 0)} 24h` : ''}` : '—', state: 'off' },
    { label: 'Top 10 hold', value: `${f.top10HolderPct.toFixed(1)}%`, state: top10State },
    { label: 'Creator holds', value: f.devHoldingPct !== null ? `${f.devHoldingPct.toFixed(1)}%` : '—', state: devState },
    { label: 'Buys / sells 1h', value: f.buyersH1 !== null && f.sellersH1 !== null ? `${formatCount(f.buyersH1)} / ${formatCount(f.sellersH1)}` : '—', state: sellState },
    { label: 'Authority', value: f.mintAuthority && f.freezeAuthority ? 'Mint + freeze' : f.mintAuthority ? 'Mint live' : f.freezeAuthority ? 'Freeze live' : 'Revoked', state: authState },
    { label: 'GT score', value: f.gtScore !== null ? `${Math.round(f.gtScore)}${f.verified ? ' · verified' : ''}` : '—', state: gtState },
  ];

  const activePreset = presetOfPrefs(prefs);

  return (
    <View style={styles.card} accessibilityLabel={`Decision check: ${verdict}`}>
      {/* Verdict header + Edit Rules button */}
      <View style={styles.top}>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={styles.head}>
            <View style={[styles.dot, { backgroundColor: color.safety[level] }]} />
            <Text style={styles.verdict}>{verdict}</Text>
          </View>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {failed.length > 0
              ? failed.map((x) => x.failMsg).join(' · ')
              : `${activePreset ? activePreset[0]!.toUpperCase() + activePreset.slice(1) : 'Custom'} profile · CoinGecko on-chain`}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setEditing(true);
          }}
          style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.75 }]}
          accessibilityRole="button"
          accessibilityLabel="Customize decision rules"
        >
          <SlidersHorizontal size={13} color={color.text.primary} strokeWidth={2} />
          <Text style={styles.editText}>Rules</Text>
        </Pressable>
      </View>

      {/* Segmented check bar */}
      {checks.length > 0 ? (
        <View style={styles.bars}>
          {checks.map((c, idx) => (
            <View
              key={idx}
              style={[
                styles.barSeg,
                { backgroundColor: c.state === 'pass' ? color.pnl.up : color.pnl.down },
              ]}
            />
          ))}
        </View>
      ) : null}

      {/* Clean 2-column metrics grid */}
      <View style={styles.grid}>
        {facts.map((x, i) => (
          <View key={x.label} style={[styles.fact, i % 2 ? styles.right : null]}>
            <View style={styles.factLabelRow}>
              {x.state !== 'off' ? (
                <View style={[styles.miniDot, { backgroundColor: x.state === 'pass' ? color.pnl.up : color.pnl.down }]} />
              ) : null}
              <Text variant="caption" tone="muted" numberOfLines={1}>
                {x.label}
              </Text>
            </View>
            <Text
              variant="numberSm"
              tone={x.state === 'fail' ? 'down' : 'primary'}
              numberOfLines={1}
              style={styles.factVal}
            >
              {x.value}
            </Text>
          </View>
        ))}
      </View>

      {/* Clean compact Settings Sheet */}
      <Sheet open={editing} onClose={() => setEditing(false)} label="Settings" tall>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Settings</Text>
            <Text variant="caption" tone="muted">
              Choose which checks apply to tokens.
            </Text>
          </View>

          {/* Subtle dark preset switcher */}
          <View style={styles.presetBar} accessibilityRole="tablist">
            {(['trench', 'balanced', 'strict'] as const).map((k) => {
              const on = activePreset === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setPrefs(SAFETY_PRESETS[k]);
                  }}
                  style={[styles.presetBtn, on && styles.presetBtnOn]}
                >
                  <Text style={[styles.presetLabel, on && styles.presetLabelOn]}>
                    {k[0]!.toUpperCase() + k.slice(1)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Compact inline threshold rows in one clean grouped card */}
          <View style={styles.sheetGroup}>
            <OptionRow
              label="Liquidity"
              value={prefs.minLiqUsd}
              options={[null, 10_000, 25_000, 100_000] as const}
              format={(v) => (v === null ? 'Off' : formatUsd(v, true))}
              onChange={(minLiqUsd) => setPrefs({ minLiqUsd })}
            />
            <OptionRow
              label="Pool age"
              value={prefs.minAgeHours}
              options={[null, 1, 6, 24] as const}
              format={(v) => (v === null ? 'Off' : `${v}h`)}
              onChange={(minAgeHours) => setPrefs({ minAgeHours })}
            />
            <OptionRow
              label="Top 10"
              value={prefs.maxTop10Pct}
              options={[null, 25, 30, 35, 50] as const}
              format={(v) => (v === null ? 'Off' : `${v}%`)}
              onChange={(maxTop10Pct) => setPrefs({ maxTop10Pct })}
            />
            <OptionRow
              label="Creator"
              value={prefs.maxDevPct}
              options={[null, 2, 5, 10] as const}
              format={(v) => (v === null ? 'Off' : `${v}%`)}
              onChange={(maxDevPct) => setPrefs({ maxDevPct })}
            />
            <OptionRow
              label="GT score"
              value={prefs.minGtScore}
              options={[null, 50, 65] as const}
              format={(v) => (v === null ? 'Off' : `${v}+`)}
              onChange={(minGtScore) => setPrefs({ minGtScore })}
              last
            />
          </View>

          {/* Native toggle rows for boolean checks */}
          <View style={styles.sheetGroup}>
            <ToggleRow
              label="Mint & freeze revoked"
              value={prefs.requireRevoked}
              onChange={(requireRevoked) => setPrefs({ requireRevoked })}
            />
            <ToggleRow
              label="1h sell pressure"
              value={prefs.checkSellPressure}
              onChange={(checkSellPressure) => setPrefs({ checkSellPressure })}
              last
            />
          </View>

          <Button label="Done" full onPress={() => setEditing(false)} />
        </ScrollView>
      </Sheet>
    </View>
  );
}

function OptionRow<T extends number | null>({
  label,
  value,
  options,
  format,
  onChange,
  last,
}: {
  label: string;
  value: T;
  options: readonly T[];
  format: (v: T) => string;
  onChange: (v: T) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.optRow, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.optPills}>
        {options.map((o) => {
          const on = o === value;
          return (
            <Pressable
              key={String(o)}
              onPress={() => {
                if (on) return;
                Haptics.selectionAsync().catch(() => {});
                onChange(o);
              }}
              style={[styles.optPill, on && styles.optPillOn]}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
            >
              <Text style={[styles.optText, on && styles.optTextOn]}>{format(o)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function ToggleRow({ label, value, onChange, last }: { label: string; value: boolean; onChange: (v: boolean) => void; last?: boolean }) {
  return (
    <View style={[styles.toggleRow, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={(v) => {
          Haptics.selectionAsync().catch(() => {});
          onChange(v);
        }}
        trackColor={{ false: color.bg.raised, true: color.pnl.up }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: space[4],
    gap: space[3],
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  head: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  dot: { width: 8, height: 8, borderRadius: 4 },
  verdict: { fontFamily: fontFamily.display, fontSize: 16, color: color.text.primary, letterSpacing: -0.2 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: color.bg.raised,
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  editText: { fontFamily: fontFamily.medium, fontSize: 12, color: color.text.primary },

  bars: { flexDirection: 'row', gap: 4, height: 4 },
  barSeg: { flex: 1, borderRadius: 2 },

  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border.hairline },
  right: { paddingRight: 0, paddingLeft: space[3] },
  fact: {
    width: '50%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    paddingVertical: space[2] + 1,
    paddingRight: space[3],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border.hairline,
  },
  factLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 },
  miniDot: { width: 5, height: 5, borderRadius: 3 },
  factVal: { fontFamily: fontFamily.medium, fontSize: 13 },

  sheetBody: { gap: space[4], paddingHorizontal: space[1], paddingBottom: space[6] },
  sheetHead: { gap: 3 },
  sheetTitle: { fontFamily: fontFamily.display, fontSize: 22, lineHeight: 28, letterSpacing: -0.5, color: color.text.primary },

  presetBar: {
    flexDirection: 'row',
    backgroundColor: color.bg.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: 3,
    gap: 3,
  },
  presetBtn: { flex: 1, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  presetBtnOn: { backgroundColor: color.bg.raised, borderWidth: 1, borderColor: color.border.strong },
  presetLabel: { fontFamily: fontFamily.medium, fontSize: 13, color: color.text.muted },
  presetLabelOn: { fontFamily: fontFamily.display, color: color.text.primary },

  sheetGroup: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.hairline },
  optRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  rowLabel: { fontFamily: fontFamily.medium, fontSize: 14, color: color.text.primary },
  optPills: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  optPill: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 },
  optPillOn: { backgroundColor: color.bg.raised, borderWidth: 1, borderColor: color.border.strong },
  optText: { fontFamily: fontFamily.medium, fontSize: 12, color: color.text.muted, fontVariant: ['tabular-nums'] },
  optTextOn: { color: color.text.primary },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
});
