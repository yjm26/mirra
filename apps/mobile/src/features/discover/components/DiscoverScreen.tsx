import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Bot, Cpu, Flame, Landmark, ScanLine, Search, TrendingUp, Wallet } from 'lucide-react-native';
import { SAFETY_PRESETS, useSession } from '@/features/session';
import { useCoinSheet } from '@/features/token';
import { openWallet } from '@/features/wallet-profile/open';
import { isSolAddress } from '@/features/tracker/copy';
import { formatPct, formatUsd, shortAddress, timeAgo } from '@/shared/lib/format';
import type { MarketToken } from '@/shared/market/schema';
import { color, fontFamily, motion, radius, space } from '@/shared/theme';
import { Button, CoinGeckoCredit, ListSkeleton, QueryView, Screen, Segmented, Tappable, Text, TokenBadge, usePullRefresh } from '@/shared/ui';
import { findToken, useTokenSearch, useNarratives, useNewPools, useScreenedPools, useTrendingTokens, type Duration, type NarrativeSector } from '../api';
import { TrendingCard } from './TrendingCard';
import { TrendingInfo } from './TrendingInfo';
import { QrScannerSheet } from './QrScannerSheet';
import { openAddress } from '../openAddress';

const WINDOWS = [
  { value: '5m', label: '5M' },
  { value: '1h', label: '1H' },
  { value: '6h', label: '6H' },
  { value: '24h', label: '24H' },
] as const;

type Mode = 'trending' | 'new' | 'screen' | 'sectors';

export function DiscoverScreen() {
  const [q, setQ] = useState('');
  const [miss, setMiss] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [mode, setMode] = useState<Mode>('trending');
  const [sectorId, setSectorId] = useState<string | null>(null);
  const [win, setWin] = useState<Duration>('24h');
  const prefs = useSession((s) => s.safetyPrefs ?? SAFETY_PRESETS.balanced);
  const recent = useSession((s) => s.recentSearches);
  const addRecent = useSession((s) => s.addRecentSearch);
  const clearRecent = useSession((s) => s.clearRecentSearches);
  const refresh = usePullRefresh([['trending'], ['tokens'], ['markets', 'narratives']]);

  const trending = useTrendingTokens(win);
  const newQ = useNewPools(mode === 'new');
  const screenQ = useScreenedPools(prefs.minLiqUsd, prefs.minAgeHours, mode === 'screen');
  const sectorsQ = useNarratives(mode === 'sectors');

  const trimmed = q.trim();
  const isAddr = isSolAddress(trimmed);
  // Wait for a pause in typing before searching.
  const [typed, setTyped] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setTyped(isAddr ? '' : trimmed), 300);
    return () => clearTimeout(t);
  }, [trimmed, isAddr]);
  const live = useTokenSearch(trimmed ? typed : '');
  const matches = trimmed && !isAddr ? (live.data ?? []).slice(0, 6) : [];

  async function submit() {
    if (!trimmed) return;
    setMiss(false);
    const hit = await findToken(trimmed);
    if (hit) {
      addRecent({ address: hit.address, label: hit.symbol || shortAddress(hit.address), kind: 'token' });
      return open(hit.address);
    }
    if (isAddr) {
      addRecent({ address: trimmed, label: shortAddress(trimmed), kind: 'wallet' });
      return openWallet(trimmed);
    }
    setMiss(true);
  }

  const open = (address: string, seed?: { address: string; symbol: string; name: string; imageUrl: string | null }) =>
    useCoinSheet.getState().open(address, seed);

  const switchMode = (m: Mode) => {
    if (m === mode) return;
    Haptics.selectionAsync().catch(() => {});
    setMode(m);
  };

  return (
    <Screen keyboardShouldPersistTaps="handled" refreshControl={refresh}>
      <View style={[styles.search, miss && styles.searchMiss]}>
        <Search color={color.text.muted} size={18} strokeWidth={1.75} />
        <TextInput
          value={q}
          onChangeText={(t) => {
            setQ(t);
            setMiss(false);
          }}
          onSubmitEditing={submit}
          placeholder="Token symbol, CA, or wallet address"
          placeholderTextColor={color.text.muted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search tokens or wallets"
          style={styles.input}
        />
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setScanning(true);
          }}
          hitSlop={8}
          style={styles.scanBtn}
          accessibilityRole="button"
          accessibilityLabel="Scan QR code"
        >
          <ScanLine size={18} color={color.text.primary} strokeWidth={1.9} />
        </Pressable>
      </View>

      {isAddr ? (
        <Animated.View entering={motion.fadeIn} style={styles.addrActions}>
          <Button
            label="Open wallet"
            size="sm"
            icon={<Wallet size={14} color={color.accent.on} strokeWidth={2} />}
            onPress={() => {
              addRecent({ address: trimmed, label: shortAddress(trimmed), kind: 'wallet' });
              openWallet(trimmed);
            }}
            style={{ flex: 1 }}
          />
          <Button
            label="Open token"
            size="sm"
            variant="secondary"
            onPress={() => {
              addRecent({ address: trimmed, label: shortAddress(trimmed), kind: 'token' });
              open(trimmed);
            }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      ) : (recent ?? []).length > 0 && !trimmed ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentRail}>
          {(recent ?? []).map((r) => (
            <Pressable
              key={r.address}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                if (r.kind === 'wallet') openWallet(r.address);
                else open(r.address);
              }}
              style={styles.recentChip}
            >
              <Text style={styles.recentText} numberOfLines={1}>
                {r.label}
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              clearRecent();
            }}
            style={styles.recentClear}
            accessibilityRole="button"
            accessibilityLabel="Clear recent searches"
          >
            <Text variant="caption" tone="muted">
              Clear
            </Text>
          </Pressable>
        </ScrollView>
      ) : null}

      {matches.length > 0 ? (
        <Animated.View entering={motion.fadeIn} style={styles.matches}>
          {matches.map((t, i) => (
            <Tappable
              key={t.address}
              style={[styles.matchRow, i > 0 && styles.matchDivide]}
              hoverColor={color.bg.raised}
              accessibilityLabel={`Open ${t.symbol}`}
              onPress={() => {
                addRecent({ address: t.address, label: t.symbol || shortAddress(t.address), kind: 'token' });
                open(t.address, t);
              }}
            >
              <TokenBadge symbol={t.symbol} imageUrl={t.imageUrl} size={34} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {t.symbol}
                </Text>
                {t.name && t.name.toLowerCase() !== t.symbol.toLowerCase() ? (
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {t.name}
                  </Text>
                ) : null}
              </View>
              <Text variant="caption" tone="muted">
                {shortAddress(t.address)}
              </Text>
            </Tappable>
          ))}
        </Animated.View>
      ) : null}

      {miss ? (
        <Animated.View entering={motion.fadeIn}>
          <Text variant="caption" tone="down">
            No token called “{trimmed}”. Try a symbol like WIF or paste an address.
          </Text>
        </Animated.View>
      ) : null}

      {/* Editorial mode tabs: Trending · New · Screener · Sectors */}
      <View style={styles.head}>
        <View style={styles.modeTabs} accessibilityRole="tablist">
          {(
            [
              { id: 'trending', label: 'Trending' },
              { id: 'new', label: 'New' },
              { id: 'screen', label: 'Screener' },
              { id: 'sectors', label: 'Sectors' },
            ] as const
          ).map((t) => {
            const on = mode === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => switchMode(t.id)}
                style={styles.modeBtn}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.modeText, on && styles.modeTextOn]}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {mode === 'trending' ? (
        <QueryView query={trending}>
          {(tokens) => (
            <View style={{ gap: space[2] }}>
              <View style={styles.trendBar}>
                <View style={{ flex: 1 }}>
                  <TrendingInfo window={win} />
                </View>
                <Segmented value={win} options={WINDOWS} onChange={setWin} />
              </View>
              {tokens.map((t, i) => (
                <Animated.View key={t.token.address} entering={motion.enterUp(Math.min(i, 8))}>
                  <TrendingCard t={t} window={win} onPress={() => open(t.token.address, t.token)} />
                </Animated.View>
              ))}
            </View>
          )}
        </QueryView>
      ) : mode === 'new' ? (
        <QueryView query={newQ} loading={<ListSkeleton count={6} />}>
          {(tokens) => (
            <View style={styles.poolList}>
              <Text variant="caption" tone="muted">
                Fresh Solana DEX pools from CoinGecko
              </Text>
              {tokens.map((t, i) => (
                <PoolRow key={t.token.address} item={t} index={i} onPress={() => open(t.token.address, t.token)} />
              ))}
            </View>
          )}
        </QueryView>
      ) : mode === 'screen' ? (
        <QueryView query={screenQ} loading={<ListSkeleton count={6} />}>
          {(tokens) => (
            <View style={styles.poolList}>
              <Text variant="caption" tone="muted">
                No honeypot
                {prefs.minLiqUsd ? ` · Liq ≥ ${formatUsd(prefs.minLiqUsd, true)}` : ''}
                {prefs.minAgeHours ? ` · Age ≥ ${prefs.minAgeHours}h` : ''}
              </Text>
              {tokens.map((t, i) => (
                <PoolRow key={t.token.address} item={t} index={i} onPress={() => open(t.token.address, t.token)} />
              ))}
            </View>
          )}
        </QueryView>
      ) : (
        <QueryView query={sectorsQ} loading={<ListSkeleton count={6} />}>
          {(sectors) => {
            const active = sectors.find((s) => s.id === sectorId) ?? sectors[0];
            if (!active) {
              return (
                <Text variant="caption" tone="muted">
                  Sector data unavailable right now.
                </Text>
              );
            }
            return <SectorView sectors={sectors} active={active} onSelect={setSectorId} onOpen={open} />;
          }}
        </QueryView>
      )}

      <CoinGeckoCredit />
      <QrScannerSheet
        open={scanning}
        onClose={() => setScanning(false)}
        onAddress={(addr) => {
          setQ(addr);
          void openAddress(addr).then((r) => addRecent({ address: r.address, label: shortAddress(r.address), kind: r.kind }));
        }}
      />
    </Screen>
  );
}

function PoolRow({ item, index, onPress }: { item: MarketToken; index: number; onPress: () => void }) {
  const pct = item.change24hPct;
  const age = item.poolCreatedAt ? timeAgo(item.poolCreatedAt).replace(' ago', '') : null;
  const meta = [
    item.fdvUsd != null ? `${formatUsd(item.fdvUsd, true)} MC` : null,
    item.liquidityUsd != null ? `Liq ${formatUsd(item.liquidityUsd, true)}` : null,
    age,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Animated.View entering={motion.enterUp(Math.min(index, 8))}>
      <Tappable style={styles.row} bleed={space[3]} hoverColor={color.bg.surface} onPress={onPress} accessibilityRole="link">
        <TokenBadge symbol={item.token.symbol} imageUrl={item.token.imageUrl} size={40} />
        <View style={styles.rowMid}>
          <Text style={styles.rowSym} numberOfLines={1}>
            {item.token.symbol}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {meta || item.token.name}
          </Text>
        </View>
        <View style={styles.rowRight}>
          <Text style={styles.rowVal}>{item.priceUsd != null ? formatUsd(item.priceUsd) : '—'}</Text>
          {pct !== null ? (
            <Text style={[styles.rowPct, { color: pct >= 0 ? color.pnl.up : color.pnl.down }]}>
              {pct >= 0 ? '▲' : '▼'} {formatPct(Math.abs(pct), Math.abs(pct) >= 1 ? 0 : 2)}
            </Text>
          ) : null}
        </View>
      </Tappable>
    </Animated.View>
  );
}

const SECTOR_ICON = {
  'ai-agents': Bot,
  depin: Cpu,
  memes: Flame,
  defi: Landmark,
  xstocks: TrendingUp,
} as const;

function SectorView({
  sectors,
  active,
  onSelect,
  onOpen,
}: {
  sectors: NarrativeSector[];
  active: NarrativeSector;
  onSelect: (id: string) => void;
  onOpen: (mint: string, seed?: { address: string; symbol: string; name: string; imageUrl: string | null }) => void;
}) {
  return (
    <View style={{ gap: space[3] }}>
      <View style={styles.sectorGrid}>
        {sectors.map((s) => {
          const on = s.id === active.id;
          const pct = s.avgChange24hPct;
          const Icon = SECTOR_ICON[s.id as keyof typeof SECTOR_ICON] ?? TrendingUp;
          return (
            <Pressable
              key={s.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSelect(s.id);
              }}
              style={[styles.sectorCard, on && styles.sectorCardOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <View style={styles.sectorTop}>
                <View style={[styles.sectorIconWrap, on && styles.sectorIconWrapOn]}>
                  <Icon size={13} color={on ? color.accent.on : color.text.secondary} strokeWidth={2} />
                </View>
                <Text style={[styles.sectorLabel, on && styles.sectorLabelOn]} numberOfLines={1}>
                  {s.label}
                </Text>
              </View>
              <View style={styles.sectorFoot}>
                {pct !== null ? (
                  <Text style={[styles.sectorPct, { color: pct >= 0 ? color.pnl.up : color.pnl.down }]}>
                    {formatPct(pct)}
                  </Text>
                ) : (
                  <Text variant="caption" tone="muted">
                    —
                  </Text>
                )}
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {s.tokens.length} coins
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Text variant="caption" tone="muted">
        {active.label} on Solana · ranked by market cap (CoinGecko)
      </Text>

      <View style={styles.poolList}>
        {active.tokens.map((t, i) => {
          const pct = t.change24hPct;
          return (
            <Animated.View key={t.id} entering={motion.enterUp(Math.min(i, 8))}>
              <Tappable
                style={styles.row}
                bleed={space[3]}
                hoverColor={color.bg.surface}
                onPress={() => t.mint && onOpen(t.mint, { address: t.mint, symbol: t.symbol, name: t.name, imageUrl: t.imageUrl })}
                accessibilityRole="link"
              >
                <TokenBadge symbol={t.symbol} imageUrl={t.imageUrl} size={40} />
                <View style={styles.rowMid}>
                  <Text style={styles.rowSym} numberOfLines={1}>
                    {t.symbol}
                  </Text>
                  <Text variant="caption" tone="muted" numberOfLines={1}>
                    {t.marketCapUsd != null ? `${formatUsd(t.marketCapUsd, true)} MC · ` : ''}
                    {t.name}
                  </Text>
                </View>
                <View style={styles.rowRight}>
                  <Text style={styles.rowVal}>{t.priceUsd != null ? formatUsd(t.priceUsd) : '—'}</Text>
                  {pct !== null ? (
                    <Text style={[styles.rowPct, { color: pct >= 0 ? color.pnl.up : color.pnl.down }]}>
                      {pct >= 0 ? '▲' : '▼'} {formatPct(Math.abs(pct), Math.abs(pct) >= 1 ? 0 : 2)}
                    </Text>
                  ) : null}
                </View>
              </Tappable>
            </Animated.View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: 46,
    paddingHorizontal: space[4],
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
    borderRadius: radius.pill,
  },
  searchMiss: { borderColor: color.pnl.down },
  input: { flex: 1, color: color.text.primary, fontFamily: fontFamily.regular, fontSize: 15 },
  scanBtn: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  addrActions: { flexDirection: 'row', gap: space[2] },
  matches: { backgroundColor: color.bg.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: color.border.hairline, overflow: 'hidden' },
  matchRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  matchDivide: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border.hairline },
  recentRail: { gap: space[2], alignItems: 'center' },
  recentChip: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline },
  recentText: { fontFamily: fontFamily.medium, fontSize: 12.5, color: color.text.secondary },
  recentClear: { paddingHorizontal: 8, paddingVertical: 6 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space[1] },
  trendBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  modeTabs: { flexDirection: 'row', alignItems: 'center', gap: space[4] },
  modeBtn: { paddingVertical: 4 },
  modeText: { fontFamily: fontFamily.medium, fontSize: 16.5, letterSpacing: -0.3, color: color.text.muted },
  modeTextOn: { fontFamily: fontFamily.display, color: color.text.primary },
  sectorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  sectorCard: {
    minWidth: '30%',
    flexGrow: 1,
    paddingHorizontal: space[3],
    paddingVertical: space[2] + 2,
    borderRadius: radius.md,
    backgroundColor: color.bg.surface,
    borderWidth: 1,
    borderColor: color.border.hairline,
    gap: 6,
  },
  sectorCardOn: {
    borderColor: color.text.primary,
    backgroundColor: color.bg.raised,
  },
  sectorTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectorIconWrap: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    backgroundColor: color.bg.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectorIconWrapOn: {
    backgroundColor: color.accent.fill,
  },
  sectorFoot: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 },
  sectorLabel: { fontFamily: fontFamily.display, fontSize: 13.5, color: color.text.secondary, flexShrink: 1 },
  sectorLabelOn: { color: color.text.primary },
  sectorPct: { fontFamily: fontFamily.display, fontSize: 13, fontVariant: ['tabular-nums'] },
  poolList: { gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: 10, borderRadius: radius.md },
  rowMid: { flex: 1, gap: 2, minWidth: 0 },
  rowSym: { fontFamily: fontFamily.display, fontSize: 15, color: color.text.primary },
  rowRight: { alignItems: 'flex-end', gap: 2, minWidth: 84 },
  rowVal: { fontFamily: fontFamily.display, fontSize: 15, color: color.text.primary, fontVariant: ['tabular-nums'] },
  rowPct: { fontFamily: fontFamily.medium, fontSize: 12, fontVariant: ['tabular-nums'] },
});
