import { useState } from 'react';
import { Pressable, Share, StyleSheet, TextInput, View } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import Animated from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { ArrowLeftRight, ArrowUpRight, Bell, BellOff, CalendarDays, Check, ChevronLeft, Clock, Copy, Pencil, Share as ShareIcon, X } from 'lucide-react-native';
import { TrackButton, useSession } from '@/features/session';
import { useShareCard } from '@/features/token';
import { CoinGeckoCredit,
  Avatar,
  Button,
  EmptyState,
  ErrorState,
  LineChart,
  ListSkeleton,
  PnlText,
  QueryView,
  Screen,
  Segmented,
  Skeleton,
  Tabs,
  Text,
  TokenBadge,
  Tappable,
  toast,
  usePullRefresh,
} from '@/shared/ui';
import {
  formatCount,
  formatDuration,
  formatPct,
  formatSignedPct,
  formatSignedUsd,
  formatUsd,
  shortAddress,
  timeAgo,
} from '@/shared/lib/format';
import { color, fontFamily, hitSlop, motion, radius, space, surface } from '@/shared/theme';
import { useRelatedWallets, useWalletFeed, useWalletProfile } from '../api';
import { knownName } from '../mock';
import { useCopyRules, useTracker, useWalletLabel } from '@/features/tracker/store';
import type { ProfileRange, RelatedWallets, WalletProfile, WalletTrade } from '../schema';
import { openWallet } from '../open';

const RANGES = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'all', label: 'All' },
] as const;
const LISTS = [
  { value: 'holdings', label: 'Holdings' },
  { value: 'tokens', label: 'PnL' },
  { value: 'feed', label: 'Feed' },
  { value: 'related', label: 'Related' },
] as const;
type List = (typeof LISTS)[number]['value'];
const BUCKETS = ['>500%', '200–500%', '0–200%', '0 to −50%', '< −50%'];
const dash = '—';


export function WalletProfileScreen({ address }: { address: string }) {
  const q = useWalletProfile(address);
  const name = useWalletLabel(address);
  const refresh = usePullRefresh([['wallet', address]]);

  return (
    <Screen refreshControl={refresh}>
      <TopBar address={address} name={name} profile={q.data} />
      {q.isError ? (
        <>
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
          <Button label="Find wallets" variant="secondary" onPress={() => router.replace('/discover')} />
        </>
      ) : (
        <QueryView query={q} loading={<ProfileSkeleton />}>
          {(p) => <Profile p={p} name={name} />}
        </QueryView>
      )}
      <CoinGeckoCredit />
    </Screen>
  );
}

function TopBar({ address, name, profile }: { address: string; name: string | null; profile?: WalletProfile }) {
  const { muted, toggleMute, walletAddress } = useSession();
  const openShare = useShareCard((s) => s.open);
  const quiet = muted.includes(address);
  const mine = walletAddress === address;

  // Your own wallet shares a PnL card; anyone else's shares a wallet card with a link.
  const shareProfile = () => {
    const st = profile?.stats['30d'];
    if (st && !mine) {
      openShare({ kind: 'wallet', wallet: address, token: null, title: name ?? undefined, pnlUsd: st.realizedUsd, roi: st.roi, sub: '' });
    } else if (st) {
      openShare({
        wallet: address,
        token: null,
        title: name ?? shortAddress(address),
        pnlUsd: st.realizedUsd,
        roi: st.roi,
        sub: `30d realized · ${st.winRate !== null ? `${formatPct(st.winRate)} win` : `${st.trades} trades`}`,
        range: '30d',
      });
    } else {
      void Share.share({ message: `${name ?? shortAddress(address)} on Mirra: https://usemirra.xyz/wallet/${address}` }).catch(() => {});
      void Clipboard.setStringAsync(`https://usemirra.xyz/wallet/${address}`).catch(() => {});
      toast.ok('Wallet link copied');
    }
  };

  return (
    <View style={styles.topBar}>
      <IconButton label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}>
        <ChevronLeft size={22} color={color.text.primary} strokeWidth={1.75} />
      </IconButton>
      <View style={styles.topRight}>
        <IconButton label="Share wallet card" onPress={shareProfile}>
          <ShareIcon size={18} color={color.text.primary} strokeWidth={1.75} />
        </IconButton>
        <IconButton label={quiet ? 'Turn alerts on' : 'Mute alerts'} onPress={() => toggleMute(address)}>
          {quiet ? (
            <BellOff size={18} color={color.text.muted} strokeWidth={1.75} />
          ) : (
            <Bell size={18} color={color.text.primary} strokeWidth={1.75} />
          )}
        </IconButton>
      </View>
    </View>
  );
}

function Profile({ p, name }: { p: WalletProfile; name: string | null }) {
  const [range, setRange] = useState<ProfileRange>('30d');
  const [list, setList] = useState<List>('holdings');
  const [tag, setTag] = useState<string | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const setLabel = useTracker((x) => x.setLabel);
  const s = p.stats[range] ?? p.stats['30d'];
  const share = useShareCard((x) => x.open);
  const mine = useSession((x) => x.walletAddress) === p.address;
  const copyOn = useCopyRules(p.address).on;
  // While the chart is scrubbed, the big number follows the marked point.
  const pt = at !== null ? s.series[at] : undefined;
  const shown = pt ? pt.usd : s.realizedUsd;
  const [whole, cents] = formatUsd(Math.abs(shown)).split('.');
  const sign = shown > 0 ? '+' : shown < 0 ? '−' : '';
  const ageDays = p.firstSeen ? Math.floor((Date.now() - p.firstSeen) / 86_400_000) : null;
  const covered = p.coverage.from ? (Date.now() - p.coverage.from) / 60_000 : null;
  const openTag = p.tags.find((t) => t.id === tag);

  return (
    <Animated.View entering={motion.fadeIn} style={{ gap: space[5] }}>
      {/* Identity */}
      <View style={{ gap: space[3] }}>
        <View style={styles.idRow}>
          <Avatar seed={p.address} size={76} />
          <View style={styles.idActions}>
            <TrackButton address={p.address} size="md" style={styles.follow} />
            <Button label={copyOn ? 'Copying' : 'Copy trade'} variant={copyOn ? 'secondary' : 'primary'} onPress={() => router.push({ pathname: '/tracker/[address]', params: { address: p.address } })} style={styles.follow} />
          </View>
        </View>
        <View style={{ gap: 4 }}>
          {editing ? (
            <View style={styles.renameRow}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Label this wallet"
                placeholderTextColor={color.text.muted}
                autoFocus
                maxLength={28}
                returnKeyType="done"
                onSubmitEditing={() => {
                  const clean = draft.trim();
                  setLabel(p.address, clean || null);
                  setEditing(false);
                  toast.ok(clean ? `Labeled "${clean}"` : 'Label cleared');
                }}
                style={styles.renameInput}
              />
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  const clean = draft.trim();
                  setLabel(p.address, clean || null);
                  setEditing(false);
                  toast.ok(clean ? `Labeled "${clean}"` : 'Label cleared');
                }}
                style={styles.renameSave}
                accessibilityRole="button"
                accessibilityLabel="Save wallet label"
              >
                <Check size={15} color={color.accent.on} strokeWidth={2.2} />
              </Pressable>
              <Pressable
                onPress={() => setEditing(false)}
                style={styles.renameCancel}
                accessibilityRole="button"
                accessibilityLabel="Cancel rename"
              >
                <X size={15} color={color.text.muted} strokeWidth={2} />
              </Pressable>
            </View>
          ) : (
            <View style={styles.nameHeadRow}>
              <Text variant="title" numberOfLines={1} style={{ flexShrink: 1 }}>
                {name ?? shortAddress(p.address)}
              </Text>
              <Pressable
                hitSlop={hitSlop}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setDraft(name ?? '');
                  setEditing(true);
                }}
                style={styles.editBtn}
                accessibilityRole="button"
                accessibilityLabel="Label wallet"
              >
                <Pencil size={13} color={color.text.muted} strokeWidth={1.9} />
              </Pressable>
            </View>
          )}
          <View style={styles.addrRow}>
            <Pressable
              style={styles.addr}
              onPress={() => {
                void Clipboard.setStringAsync(p.address).catch(() => {});
                toast.ok('Address copied');
              }}
              hitSlop={hitSlop}
              accessibilityRole="button"
              accessibilityLabel="Copy wallet address"
            >
              <Text variant="caption" tone="muted">
                {name ? shortAddress(p.address) : 'Copy address'}
              </Text>
              <Copy size={12} color={color.text.muted} strokeWidth={1.75} />
            </Pressable>
            <Text variant="caption" tone="muted">
              ·
            </Text>
            <Pressable
              style={styles.addr}
              onPress={() => void WebBrowser.openBrowserAsync(`https://solscan.io/account/${p.address}`).catch(() => {})}
              hitSlop={hitSlop}
              accessibilityRole="link"
              accessibilityLabel="View on Solscan"
            >
              <Text variant="caption" tone="muted">
                Solscan
              </Text>
              <ArrowUpRight size={12} color={color.text.muted} strokeWidth={1.75} />
            </Pressable>
          </View>
        </View>
        {p.tags.length ? (
          <View style={{ gap: space[2] }}>
            <View style={styles.tags}>
              {p.tags.map((t) => (
                <Pressable
                  key={t.id}
                  onPress={() => setTag(tag === t.id ? null : t.id)}
                  style={[styles.tag, tag === t.id && styles.tagOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: tag === t.id }}
                  accessibilityHint={t.reason}
                >
                  <Text variant="caption" style={{ color: tag === t.id ? color.accent.on : color.text.secondary }}>
                    {t.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            {openTag ? (
              <Animated.View entering={motion.fadeIn}>
                <Text variant="caption" tone="muted">
                  {openTag.reason}
                </Text>
              </Animated.View>
            ) : null}
          </View>
        ) : null}
        <View style={styles.inline}>
          <Text variant="bodyStrong">{formatUsd(p.portfolioUsd, true)}</Text>
          <Text tone="muted">Portfolio</Text>
          {p.sol !== null ? (
            <>
              <Text variant="bodyStrong" style={{ marginLeft: space[3] }}>
                {formatCount(p.sol)}
              </Text>
              <Text tone="muted">SOL</Text>
            </>
          ) : null}
        </View>
        <View style={styles.meta}>
          {p.avgHoldMins !== null ? (
            <Meta
              icon={<Clock size={14} color={color.text.muted} strokeWidth={1.75} />}
              label={`${formatDuration(p.avgHoldMins)} median hold`}
            />
          ) : null}
          <Meta
            icon={<ArrowLeftRight size={14} color={color.text.muted} strokeWidth={1.75} />}
            label={`${formatCount(p.stats['30d'].trades)} trades`}
          />
          {ageDays !== null ? (
            <Meta icon={<CalendarDays size={14} color={color.text.muted} strokeWidth={1.75} />} label={`${formatCount(ageDays)}d old`} />
          ) : null}
        </View>
      </View>

      <View style={styles.rule} />

      {/* Realized PnL */}
      <View style={styles.hero}>
        <View style={styles.pnlHead}>
          <Text variant="caption" tone="onInverseMuted">
            Realized PnL
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
            <Segmented value={range} onChange={(r) => (setAt(null), setRange(r))} options={p.stats.all ? RANGES : RANGES.slice(0, 3)} inverse />
            {mine ? (
              <IconButton
                inverse
                label="Share PnL card"
                onPress={() =>
                  share({
                    wallet: p.address,
                    token: null,
                    title: name ?? undefined,
                    pnlUsd: s.realizedUsd,
                    roi: s.roi,
                    sub: `Realized · ${range === 'all' ? 'all time' : range} · ${s.tokens} tokens${s.winRate !== null ? ` · ${formatPct(s.winRate, 0)} win rate` : ''}`,
                    range,
                  })
                }
              >
                <ShareIcon size={18} color={color.onInverse.primary} strokeWidth={1.75} />
              </IconButton>
            ) : null}
          </View>
        </View>
        <Text
          style={[
            styles.big,
            {
              color: shown > 0 ? color.onInverse.up : shown < 0 ? color.onInverse.down : color.onInverse.primary,
            },
          ]}
          accessibilityLabel={`Realized PnL ${formatSignedUsd(shown)}`}
        >
          {sign}
          {whole}
          {Math.abs(shown) < 100_000 && cents ? <Text style={[styles.big, { color: color.onInverse.muted }]}>.{cents}</Text> : null}
        </Text>
        {pt ? (
          <Text variant="caption" tone="onInverseMuted">
            {timeAgo(pt.ts)}
          </Text>
        ) : (
          <Text variant="caption" tone="onInverseMuted">
            {s.roi !== null ? (
              <Text variant="caption" tone={s.roi >= 0 ? 'onInverseUp' : 'onInverseDown'}>
                {formatSignedPct(s.roi)} ROI
              </Text>
            ) : null}
            {`${s.roi !== null ? '  ·  ' : ''}${s.tokens} tokens · ${range === 'all' ? 'all time' : range}`}
          </Text>
        )}
        {!p.coverage.complete && covered !== null ? (
          <Text variant="caption" tone="onInverseMuted">
            {p.coverage.capped ? `Bot-level wallet: covers the last ${formatDuration(covered)}` : `Busy wallet: covers the last ${formatDuration(covered)} so far, more loading`}
          </Text>
        ) : null}
        {s.series.length > 1 ? <LineChart data={s.series.map((x) => x.usd)} height={150} onScrub={setAt} inverse /> : null}
      </View>

      {/* Stats */}
      <View style={styles.block}>
        <View style={styles.grid}>
          <Stat label="Win rate" value={s.winRate !== null ? formatPct(s.winRate, 1) : dash} />
          <Stat
            label="Unrealized"
            value={formatSignedUsd(Math.round(s.unrealizedUsd), true)}
            tone={s.unrealizedUsd >= 1 ? 'up' : s.unrealizedUsd <= -1 ? 'down' : undefined}
          />
          <Stat
            label="Median ROI"
            value={s.medianRoi !== null ? formatSignedPct(s.medianRoi) : dash}
            tone={s.medianRoi === null ? undefined : s.medianRoi >= 0 ? 'up' : 'down'}
          />
          <Stat label="Median entry MC" value={s.avgEntryMcUsd !== null ? formatUsd(s.avgEntryMcUsd, true) : dash} />
          <Stat label="Volume" value={formatUsd(s.volumeUsd, true)} />
          <Stat
            label="Copy score"
            value={p.copyScore !== null ? String(p.copyScore) : dash}
            sub={p.copyScore === null ? 'Few trades' : p.copyScore >= 66 ? 'High' : p.copyScore >= 33 ? 'Medium' : 'Low'}
          />
        </View>
        <Distribution dist={s.dist} />
      </View>

      {/* Lists */}
      <View style={{ gap: space[2] }}>
        <Tabs value={list} onChange={setList} options={LISTS} />
        {list === 'tokens' &&
          (p.topTokens.length ? (
            p.topTokens.map((t, i) => <TokenRow key={t.token.address} i={i} t={t} />)
          ) : (
            <EmptyState title="No closed trades yet" body="No sells yet." />
          ))}
        {list === 'holdings' &&
          (p.holdings.length ? (
            p.holdings.map((h, i) => <HoldingRow key={h.token.address} i={i} h={h} />)
          ) : (
            <EmptyState title="Nothing held" body="No priced tokens." />
          ))}
        {list === 'feed' && <FeedList address={p.address} />}
        {list === 'related' && <RelatedList address={p.address} />}
      </View>
    </Animated.View>
  );
}

function Distribution({ dist }: { dist: WalletProfile['stats']['30d']['dist'] }) {
  const total = dist.reduce((a, b) => a + b, 0);
  if (!total) return null;
  const tones = [color.pnl.up, color.pnl.up, color.pnl.up, color.pnl.down, color.pnl.down];
  const alpha = [1, 0.6, 0.3, 0.35, 1];
  return (
    <View style={styles.dist}>
      <Text variant="caption" tone="muted">
        Trade results · {total} tokens sold
      </Text>
      <View style={styles.distBar}>
        {dist.map((n, i) => (n ? <View key={i} style={{ flex: n, backgroundColor: tones[i], opacity: alpha[i] }} /> : null))}
      </View>
      <View style={styles.legend}>
        {dist.map((n, i) => (
          <View key={i} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: tones[i], opacity: alpha[i] }]} />
            <Text variant="caption" tone="muted">
              {BUCKETS[i]}
            </Text>
            <Text variant="caption" tone="primary">
              {n}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function TokenRow({ t, i }: { t: WalletProfile['topTokens'][number]; i: number }) {
  return (
    <Animated.View entering={motion.enterUp(i)}>
      <Pressable
        style={styles.row}
        onPress={() =>
          router.push({
            pathname: '/token/[address]',
            params: { address: t.token.address },
          })
        }
        accessibilityRole="link"
      >
        <TokenBadge symbol={t.token.symbol} imageUrl={t.token.imageUrl} size={40} />
        <View style={styles.rowMid}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {t.token.symbol}
          </Text>
          {t.roi !== null ? (
            <Text variant="caption" tone={t.roi >= 0 ? 'up' : 'down'}>
              {formatSignedPct(t.roi, 0)} ROI
            </Text>
          ) : null}
        </View>
        <View style={styles.rowEnd}>
          <PnlText variant="numberSm" value={t.pnlUsd} compact />
          <Text variant="caption" tone="muted">
            {t.open ? (Math.abs(t.unrealizedUsd) >= 1 ? `${formatSignedUsd(t.unrealizedUsd, true)} open` : 'Still holding') : 'Closed'}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

export function HoldingRow({ h, i }: { h: WalletProfile['holdings'][number]; i: number }) {
  return (
    <Animated.View entering={motion.enterUp(i)}>
      <Tappable style={styles.row} onPress={() => router.push({ pathname: '/token/[address]', params: { address: h.token.address } })} accessibilityRole="link" accessibilityLabel={`Open ${h.token.symbol}`}>
        <TokenBadge symbol={h.token.symbol} imageUrl={h.token.imageUrl} size={40} />
        <View style={styles.rowMid}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {h.token.symbol}
            {h.supplyPct != null && h.supplyPct >= 0.0005 ? (
              <Text variant="caption" tone="muted">{`  ${formatPct(h.supplyPct, 2)} of supply`}</Text>
            ) : null}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {h.avgEntryMcUsd ? `Avg ${formatUsd(h.avgEntryMcUsd, true)} → ` : 'MC '}
            {h.mcUsd ? formatUsd(h.mcUsd, true) : '—'}
            {h.avgEntryMcUsd ? ' MC' : ''}
          </Text>
        </View>
        <View style={styles.rowEnd}>
          <Text variant="numberSm">{formatUsd(h.valueUsd)}</Text>
          {h.pnlUsd != null && h.costUsd ? (
            <Text variant="caption" tone={h.pnlUsd >= 0 ? 'up' : 'down'} style={{ fontVariant: ['tabular-nums'] }}>
              {formatSignedUsd(h.pnlUsd, true)} · {h.pnlUsd >= 0 ? '+' : '−'}
              {formatPct(Math.abs(h.pnlUsd / h.costUsd))}
            </Text>
          ) : (
            <Text variant="caption" tone="muted">
              {formatCount(h.amount)}
            </Text>
          )}
        </View>
      </Tappable>
    </Animated.View>
  );
}

export function FeedList({ address }: { address: string }) {
  const q = useWalletFeed(address);
  return (
    <QueryView
      query={q}
      isEmpty={(d) => d.length === 0}
      loading={<ListSkeleton count={5} />}
      empty={<EmptyState title="No trades in 30 days" body="No trades yet." />}
    >
      {(d) => (
        <View>
          {d.map((a, i) => (
            <TradeRow key={a.id} a={a} i={i} />
          ))}
        </View>
      )}
    </QueryView>
  );
}

function TradeRow({ a, i }: { a: WalletTrade; i: number }) {
  const buy = a.side === 'buy';
  // Sub line shows what the dollar figure doesn't: token amount, or SOL paid.
  const paid = a.quote === 'SOL' ? `${formatCount(a.quoteAmount)} SOL` : `${formatCount(a.amount)} ${a.token.symbol}`;
  return (
    <Animated.View entering={motion.enterUp(Math.min(i, 8))}>
      <Tappable style={styles.row} onPress={() => router.push({ pathname: '/token/[address]', params: { address: a.token.address } })} accessibilityRole="link" accessibilityLabel={`${buy ? 'Bought' : 'Sold'} ${a.token.symbol}`}>
      <View>
        <TokenBadge symbol={a.token.symbol} imageUrl={a.token.imageUrl} size={40} />
        <View style={[styles.side, { backgroundColor: buy ? color.pnl.up : color.pnl.down }]} />
      </View>
      <View style={styles.rowMid}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {buy ? 'Bought' : 'Sold'} {a.token.symbol}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {[paid, a.mcUsd ? `MC ${formatUsd(a.mcUsd, true)}` : null, a.venue, timeAgo(a.at)].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <View style={styles.rowEnd}>
        <Text variant="numberSm">{formatUsd(a.totalUsd)}</Text>
        <Text variant="caption" tone="muted">
          {a.holdPct === null ? (buy ? '' : 'Sold all') : `Holds ${formatPct(a.holdPct, 2)}`}
        </Text>
      </View>
      </Tappable>
    </Animated.View>
  );
}

function RelatedList({ address }: { address: string }) {
  const q = useRelatedWallets(address);
  const name = useWalletLabel(address);
  return (
    <QueryView query={q} loading={<ListSkeleton count={4} />}>
      {(r) => <RelatedBody address={address} name={name} r={r} />}
    </QueryView>
  );
}

const RELATION: Record<RelatedWallets['counterparties'][number]['relation'], string> = {
  both: 'Both ways',
  sends_to: 'Sends to',
  receives_from: 'Receives from',
  funder: 'Funded by',
  same_funder: 'Same funder',
};

// Interactive on-chain wallet cluster graph: center wallet linked to funder, side wallets, and transfer partners.
function RelatedGraph({ address, name, r }: { address: string; name: string | null; r: RelatedWallets }) {
  const [width, setWidth] = useState(0);
  const H = 224;
  const cx = width / 2;
  const cy = H / 2 + 4;

  type Node = {
    address: string;
    label: string;
    kind: 'funder' | 'side' | 'partner';
    x: number;
    y: number;
    linkable: boolean;
    weight: number;
  };

  const nodes: Node[] = [];
  if (width > 0) {
    const rx = Math.min(width * 0.36, 134);
    const ry = 76;

    if (r.funder) {
      nodes.push({
        address: r.funder.address,
        label: r.funder.label ?? shortAddress(r.funder.address),
        kind: 'funder',
        x: cx,
        y: cy - ry,
        linkable: !r.funder.label,
        weight: 2,
      });
    }

    const sides = r.sameFunder.slice(0, 3);
    sides.forEach((w, i) => {
      const spread = sides.length === 1 ? [Math.PI] : sides.length === 2 ? [Math.PI * 0.78, Math.PI * 1.22] : [Math.PI * 0.72, Math.PI, Math.PI * 1.28];
      const a = spread[i]!;
      nodes.push({
        address: w.address,
        label: knownName(w.address) ?? shortAddress(w.address),
        kind: 'side',
        x: cx + Math.cos(a) * rx,
        y: cy + Math.sin(a) * ry,
        linkable: true,
        weight: 1.5,
      });
    });

    const partners = r.counterparties.slice(0, 3);
    partners.forEach((c, i) => {
      const spread = partners.length === 1 ? [0] : partners.length === 2 ? [-Math.PI * 0.22, Math.PI * 0.22] : [-Math.PI * 0.28, 0, Math.PI * 0.28];
      const a = spread[i]!;
      nodes.push({
        address: c.address,
        label: c.label ?? knownName(c.address) ?? shortAddress(c.address),
        kind: 'partner',
        x: cx + Math.cos(a) * rx,
        y: cy + Math.sin(a) * ry,
        linkable: !c.label,
        weight: Math.min(3, 1 + c.transfers * 0.35),
      });
    });
  }

  const nodeColor = (kind: Node['kind']) =>
    kind === 'funder' ? '#F5A623' : kind === 'side' ? color.pnl.up : '#8E96A8';

  const centerLabel = (name ?? shortAddress(address)).slice(0, 10);

  return (
    <View style={styles.graphCard} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.graphHead}>
        <Text variant="label" tone="muted">
          CLUSTER MAP
        </Text>
        <Text variant="caption" tone="muted" style={{ fontSize: 11 }}>
          Tap any node
        </Text>
      </View>

      <View style={{ height: H }}>
        {width > 0 ? (
          <>
            <Svg width={width} height={H}>
              {/* Subtle orbital guide */}
              <Circle cx={cx} cy={cy} r={Math.min(width * 0.35, 118)} stroke={color.border.hairline} strokeWidth={1} strokeDasharray="3 5" fill="none" />

              {/* Edges */}
              {nodes.map((n) => (
                <Line
                  key={`e-${n.kind}-${n.address}`}
                  x1={cx}
                  y1={cy}
                  x2={n.x}
                  y2={n.y}
                  stroke={nodeColor(n.kind)}
                  strokeOpacity={0.45}
                  strokeWidth={n.weight}
                  strokeDasharray={n.kind === 'side' ? '4 4' : undefined}
                />
              ))}

              {/* Center wallet node */}
              <Circle cx={cx} cy={cy} r={24} fill={color.accent.fill} opacity={0.12} />
              <Circle cx={cx} cy={cy} r={16} fill={color.accent.fill} />
              <SvgText x={cx} y={cy + 30} fill={color.text.primary} fontSize={11} fontWeight="600" textAnchor="middle">
                {centerLabel}
              </SvgText>

              {/* Linked nodes */}
              {nodes.map((n) => {
                const c = nodeColor(n.kind);
                const lbl = n.label.length > 10 ? `${n.label.slice(0, 9)}…` : n.label;
                return (
                  <G key={`n-${n.kind}-${n.address}`}>
                    <Circle cx={n.x} cy={n.y} r={14} fill={c} opacity={0.16} />
                    <Circle cx={n.x} cy={n.y} r={8} fill={color.bg.surface} stroke={c} strokeWidth={2.2} />
                    <SvgText x={n.x} y={n.y + 22} fill={color.text.secondary} fontSize={10} fontWeight="500" textAnchor="middle">
                      {lbl}
                    </SvgText>
                  </G>
                );
              })}
            </Svg>

            {/* Invisible tap targets over linkable nodes */}
            {nodes
              .filter((n) => n.linkable)
              .map((n) => (
                <Pressable
                  key={`hit-${n.kind}-${n.address}`}
                  onPress={() => openWallet(n.address)}
                  accessibilityRole="link"
                  accessibilityLabel={`Open ${n.label}`}
                  style={[styles.nodeHit, { left: n.x - 22, top: n.y - 22 }]}
                />
              ))}
          </>
        ) : null}
      </View>

      <View style={styles.graphLegend}>
        <View style={styles.legendItem}>
          <View style={[styles.graphDot, { backgroundColor: '#F5A623' }]} />
          <Text variant="caption" tone="muted" style={{ fontSize: 11 }}>
            Funder
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.graphDot, { backgroundColor: color.pnl.up }]} />
          <Text variant="caption" tone="muted" style={{ fontSize: 11 }}>
            Side wallet
          </Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.graphDot, { backgroundColor: '#8E96A8' }]} />
          <Text variant="caption" tone="muted" style={{ fontSize: 11 }}>
            Transfers
          </Text>
        </View>
      </View>
    </View>
  );
}

function RelatedBody({ address, name, r }: { address: string; name: string | null; r: RelatedWallets }) {
  const followMany = useSession((s) => s.followMany);
  const followed = useSession((s) => s.followed);
  if (!r.funder && !r.sameFunder.length && !r.counterparties.length)
    return <EmptyState title="No linked wallets" body="No funding or transfer links found for this wallet." />;

  const sideAddrs = r.sameFunder.map((w) => w.address);
  const allSidesTracked = sideAddrs.length > 0 && sideAddrs.every((a) => followed.includes(a));

  return (
    <View style={{ gap: space[4], paddingTop: space[2] }}>
      <RelatedGraph address={address} name={name} r={r} />
      {r.funder ? (
        <Section title="FUNDED BY" hint="Initial SOL source">
          <WalletLine
            address={r.funder.address}
            label={r.funder.label}
            badge={r.funder.label ? 'Exchange' : 'Funder'}
            detail={[
              r.funder.sol ? `${formatCount(r.funder.sol)} SOL` : null,
              r.funder.firstSeen ? timeAgo(r.funder.firstSeen) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            link={!r.funder.label}
            last
          />
        </Section>
      ) : null}

      {r.sameFunder.length ? (
        <Section
          title={`SIDE WALLETS · ${r.sameFunder.length}`}
          hint="Same funder"
          action={
            sideAddrs.length > 1 ? (
              <Button
                label={allSidesTracked ? 'All tracked' : `Track all ${sideAddrs.length}`}
                size="sm"
                variant={allSidesTracked ? 'secondary' : 'primary'}
                disabled={allSidesTracked}
                onPress={() => followMany(sideAddrs)}
              />
            ) : undefined
          }
        >
          {r.sameFunder.map((w, i) => (
            <WalletLine
              key={w.address}
              address={w.address}
              label={knownName(w.address)}
              detail={`Got ${formatCount(w.sol)} SOL · ${timeAgo(w.at)}`}
              last={i === r.sameFunder.length - 1}
            />
          ))}
        </Section>
      ) : null}

      {r.counterparties.length ? (
        <Section title={`TRANSFERS WITH · ${r.counterparties.length}`} hint="Frequent SOL partners">
          {r.counterparties.map((c, i) => (
            <WalletLine
              key={c.address}
              address={c.address}
              label={c.label ?? knownName(c.address)}
              badge={RELATION[c.relation]}
              detail={[
                c.solOut ? `${formatCount(c.solOut)} SOL out` : null,
                c.solIn ? `${formatCount(c.solIn)} SOL in` : null,
                `${c.transfers}×`,
              ]
                .filter(Boolean)
                .join(' · ')}
              link={!c.label}
              last={i === r.counterparties.length - 1}
            />
          ))}
        </Section>
      ) : null}
    </View>
  );
}

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <View style={{ gap: space[2] }}>
      <View style={styles.relHead}>
        <View style={{ flex: 1, gap: 1 }}>
          <Text variant="label" tone="muted">
            {title}
          </Text>
          {hint ? (
            <Text variant="caption" tone="muted" style={{ fontSize: 11 }}>
              {hint}
            </Text>
          ) : null}
        </View>
        {action}
      </View>
      <View style={styles.relCard}>{children}</View>
    </View>
  );
}

function WalletLine({
  address,
  label,
  badge,
  detail,
  link = true,
  last,
}: {
  address: string;
  label: string | null;
  badge?: string;
  detail: string;
  link?: boolean;
  last?: boolean;
}) {
  const main = (
    <>
      <Avatar seed={address} size={38} />
      <View style={styles.rowMid}>
        <View style={styles.relNameRow}>
          <Text variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>
            {label ?? shortAddress(address)}
          </Text>
          {badge ? (
            <View style={styles.relBadge}>
              <Text variant="caption" tone="secondary" style={{ fontSize: 10 }}>
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </>
  );
  return (
    <View style={[styles.relRow, !last && styles.relDivide]}>
      {link ? (
        <Tappable style={styles.relRowMain} hoverColor={color.bg.raised} onPress={() => openWallet(address)} accessibilityRole="link">
          {main}
        </Tappable>
      ) : (
        <View style={styles.relRowMain}>{main}</View>
      )}
      {link ? <TrackButton address={address} /> : null}
    </View>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'up' | 'down' }) {
  return (
    <View style={styles.stat}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="numberSm" tone={tone}>
        {value}
        {sub ? <Text variant="caption" tone="muted">{`  ${sub}`}</Text> : null}
      </Text>
    </View>
  );
}

function Meta({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <View style={styles.metaItem}>
      {icon}
      <Text variant="caption" tone="muted">
        {label}
      </Text>
    </View>
  );
}

function IconButton({ label, onPress, children, inverse }: { label: string; onPress: () => void; children: React.ReactNode; inverse?: boolean }) {
  return (
    <Pressable onPress={onPress} hitSlop={hitSlop} accessibilityRole="button" accessibilityLabel={label} style={[styles.iconBtn, inverse && styles.iconBtnInverse]}>
      {children}
    </Pressable>
  );
}

// Same blocks as the loaded page, so nothing jumps when data lands.
function ProfileSkeleton() {
  return (
    <View style={{ gap: space[5] }} accessibilityRole="progressbar" accessibilityLabel="Loading wallet">
      <View style={{ gap: space[3] }}>
        <View style={styles.idRow}>
          <Skeleton width={76} height={76} round />
          <Skeleton width={120} height={50} round />
        </View>
        <View style={{ gap: 6 }}>
          <Skeleton width="48%" height={30} />
          <Skeleton width={96} height={14} />
        </View>
        <View style={styles.tags}>
          <Skeleton width={64} height={26} />
          <Skeleton width={74} height={26} />
          <Skeleton width={70} height={26} />
        </View>
        <Skeleton width="58%" height={20} />
        <Skeleton width="80%" height={14} />
      </View>
      <View style={styles.rule} />
      <View style={{ gap: space[2] }}>
        <View style={styles.pnlHead}>
          <Skeleton width={90} height={14} />
          <Skeleton width={92} height={30} />
        </View>
        <Skeleton width="66%" height={50} />
        <Skeleton width="40%" height={14} />
        <Skeleton height={150} />
      </View>
      <View style={styles.block}>
        <View style={styles.grid}>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={[styles.stat, { gap: 8 }]}>
              <Skeleton width="50%" height={12} />
              <Skeleton width="40%" height={16} />
            </View>
          ))}
        </View>
        <View style={styles.dist}>
          <Skeleton width="45%" height={12} />
          <Skeleton height={8} />
          <Skeleton width="85%" height={12} />
        </View>
      </View>
      <Text variant="caption" tone="muted">
        Reading this wallet’s trades. Busy wallets take a few seconds.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topRight: { flexDirection: 'row', gap: space[2] },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: color.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnInverse: { backgroundColor: color.onInverse.raised },
  hero: { backgroundColor: color.bg.inverse, borderRadius: radius.xl, padding: space[5], gap: space[2], overflow: 'hidden' },
  idRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  follow: { minWidth: 110 },
  idActions: { flexDirection: 'row', gap: space[2] },
  addr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    alignSelf: 'flex-start',
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  tag: {
    borderRadius: radius.pill,
    backgroundColor: color.bg.raised,
    paddingHorizontal: space[3],
    paddingVertical: 3,
  },
  tagOn: { backgroundColor: color.accent.fill },
  inline: { flexDirection: 'row', alignItems: 'baseline', gap: space[1] },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space[4],
    rowGap: space[2],
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rule: {
    height: 1,
    backgroundColor: color.border.hairline,
    marginHorizontal: -space[5],
  },
  pnlHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  big: {
    fontFamily: 'Switzer-Semibold',
    fontSize: 38,
    lineHeight: 44,
    letterSpacing: -1.3,
    fontVariant: ['tabular-nums'],
  },
  block: { ...surface.card, borderWidth: 1, borderColor: color.border.hairline, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginRight: -1 },
  stat: {
    width: '50%',
    padding: space[4],
    gap: 2,
    borderColor: color.border.hairline,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  dist: { padding: space[4], gap: space[3] },
  distBar: { flexDirection: 'row', height: 8, overflow: 'hidden', gap: 2 },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space[4],
    rowGap: space[1],
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[3],
  },
  rowMid: { flex: 1, gap: 2, minWidth: 0 },
  rowEnd: { alignItems: 'flex-end', gap: 2 },
  relHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space[2] },
  relCard: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  relRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingRight: space[3] },
  relRowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], paddingLeft: space[3] },
  relDivide: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.hairline },
  relNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  relBadge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, backgroundColor: color.bg.raised },
  graphCard: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  graphHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space[4],
    paddingTop: space[3],
  },
  nodeHit: { position: 'absolute', width: 44, height: 44, borderRadius: 22 },
  graphLegend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space[4],
    paddingVertical: space[2] + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border.hairline,
  },
  graphDot: { width: 7, height: 7, borderRadius: 4 },
  side: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: color.bg.base,
  },
  nameHeadRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  editBtn: { width: 26, height: 26, borderRadius: radius.pill, backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline, alignItems: 'center', justifyContent: 'center' },
  renameRow: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  renameInput: { flex: 1, height: 40, paddingHorizontal: space[3], borderRadius: radius.md, backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.strong, color: color.text.primary, fontFamily: fontFamily.medium, fontSize: 15 },
  renameSave: { width: 34, height: 34, borderRadius: radius.pill, backgroundColor: color.accent.fill, alignItems: 'center', justifyContent: 'center' },
  renameCancel: { width: 34, height: 34, borderRadius: radius.pill, backgroundColor: color.bg.surface, borderWidth: 1, borderColor: color.border.hairline, alignItems: 'center', justifyContent: 'center' },
  addrRow: { flexDirection: 'row', alignItems: 'center', gap: space[2], flexWrap: 'wrap' },
});
