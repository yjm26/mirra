import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { ArrowLeftRight, Bell, BellOff, CalendarDays, ChevronLeft, Clock, Copy, Share as ShareIcon } from 'lucide-react-native';
import { useSession } from '@/features/session';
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
import { color, hitSlop, motion, radius, space, surface } from '@/shared/theme';
import { useRelatedWallets, useWalletFeed, useWalletProfile } from '../api';
import { knownName } from '../mock';
import { useCopyRules, useWalletLabel } from '@/features/tracker/store';
import type { ProfileRange, RelatedWallets, WalletProfile, WalletTrade } from '../schema';
import { openWallet } from '../open';

const RANGES = [
  { value: '24h', label: '24h' },
  { value: '7d', label: '7d' },
  { value: '30d', label: '30d' },
  { value: 'all', label: 'All' },
] as const;
const LISTS = [
  { value: 'tokens', label: 'Tokens' },
  { value: 'holdings', label: 'Holdings' },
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
      <TopBar address={address} name={name} />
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

function TopBar({ address, name }: { address: string; name: string | null }) {
  const { muted, toggleMute } = useSession();
  const quiet = muted.includes(address);
  return (
    <View style={styles.topBar}>
      <IconButton label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))}>
        <ChevronLeft size={22} color={color.text.primary} strokeWidth={1.75} />
      </IconButton>
      <View style={styles.topRight}>
        <IconButton
          label="Share wallet"
          onPress={() =>
            Share.share({
              message: `${name ?? shortAddress(address)} on Mirra: ${address}`,
            }).catch(() => {})
          }
        >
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
  const { followed, toggleFollow } = useSession();
  const [range, setRange] = useState<ProfileRange>('30d');
  const [list, setList] = useState<List>('tokens');
  const [tag, setTag] = useState<string | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const s = p.stats[range] ?? p.stats['30d'];
  const share = useShareCard((x) => x.open);
  const on = followed.includes(p.address);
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
            <Button
              label={on ? 'Tracking' : 'Track'}
              variant={on ? 'secondary' : 'primary'}
              onPress={() => toggleFollow(p.address)}
              style={styles.follow}
              accessibilityState={{ selected: on }}
            />
            <Button label={copyOn ? 'Copying' : 'Copy trade'} variant="secondary" onPress={() => router.push({ pathname: '/tracker/[address]', params: { address: p.address } })} style={styles.follow} />
          </View>
        </View>
        <View style={{ gap: 2 }}>
          <Text variant="title" numberOfLines={1}>
            {name ?? shortAddress(p.address)}
          </Text>
          <Pressable
            style={styles.addr}
            onPress={() => Clipboard.setStringAsync(p.address)}
            hitSlop={hitSlop}
            accessibilityRole="button"
            accessibilityLabel="Copy wallet address"
          >
            <Text variant="caption" tone="muted">
              {name ? shortAddress(p.address) : 'Copy address'}
            </Text>
            <Copy size={12} color={color.text.muted} strokeWidth={1.75} />
          </Pressable>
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
                  <Text variant="caption" tone={tag === t.id ? 'primary' : 'secondary'}>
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
            <IconButton
              inverse
              label="Share PnL card"
              onPress={() =>
                share({
                  wallet: p.address,
                  token: null,
                  title: name ?? 'Realized PnL',
                  pnlUsd: s.realizedUsd,
                  roi: s.roi,
                  sub: `Realized · ${range === 'all' ? 'all time' : range} · ${s.tokens} tokens${s.winRate !== null ? ` · ${formatPct(s.winRate, 0)} win rate` : ''}`,
                })
              }
            >
              <ShareIcon size={18} color={color.onInverse.primary} strokeWidth={1.75} />
            </IconButton>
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
  return (
    <QueryView query={q} loading={<ListSkeleton count={4} />}>
      {(r) => <RelatedBody r={r} />}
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

function RelatedBody({ r }: { r: RelatedWallets }) {
  if (!r.funder && !r.sameFunder.length && !r.counterparties.length)
    return <EmptyState title="No linked wallets" body="No linked wallets found." />;
  return (
    <View style={{ gap: space[4], paddingTop: space[2] }}>
      {r.funder ? (
        <Section title="Funded by">
          <WalletLine
            address={r.funder.address}
            label={r.funder.label}
            detail={[
              r.funder.sol ? `First ${formatCount(r.funder.sol)} SOL` : null,
              r.funder.firstSeen ? timeAgo(r.funder.firstSeen) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            link={!r.funder.label}
          />
        </Section>
      ) : null}
      {r.sameFunder.length ? (
        <Section title="Same funder" hint="Funded by the same wallet">
          {r.sameFunder.map((w) => (
            <WalletLine
              key={w.address}
              address={w.address}
              label={knownName(w.address)}
              detail={`Got ${formatCount(w.sol)} SOL · ${timeAgo(w.at)}`}
            />
          ))}
        </Section>
      ) : null}
      {r.counterparties.length ? (
        <Section title="Moves money with">
          {r.counterparties.map((c) => (
            <WalletLine
              key={c.address}
              address={c.address}
              label={c.label ?? knownName(c.address)}
              detail={[
                RELATION[c.relation],
                c.solOut ? `${formatCount(c.solOut)} SOL out` : null,
                c.solIn ? `${formatCount(c.solIn)} SOL in` : null,
                `${c.transfers}×`,
              ]
                .filter(Boolean)
                .join(' · ')}
              link={!c.label}
            />
          ))}
        </Section>
      ) : null}
    </View>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <View>
      <Text variant="caption" tone="muted">
        {title}
        {hint ? ` · ${hint}` : ''}
      </Text>
      {children}
    </View>
  );
}

function WalletLine({ address, label, detail, link = true }: { address: string; label: string | null; detail: string; link?: boolean }) {
  const body = (
    <>
      <Avatar seed={address} size={40} />
      <View style={styles.rowMid}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {label ?? shortAddress(address)}
        </Text>
        <Text variant="caption" tone="muted" numberOfLines={1}>
          {detail}
        </Text>
      </View>
    </>
  );
  return link ? (
    <Tappable style={styles.row} bleed={space[3]} onPress={() => openWallet(address)} accessibilityRole="link">
      {body}
    </Tappable>
  ) : (
    <View style={styles.row}>{body}</View>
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
    borderWidth: 1,
    borderColor: color.border.hairline,
    paddingHorizontal: space[3],
    paddingVertical: 3,
  },
  tagOn: { borderColor: color.text.primary },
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
    fontFamily: 'Switzer-Light',
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -1.1,
    fontVariant: ['tabular-nums'],
  },
  block: { ...surface.card, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginRight: -2 },
  stat: {
    width: '50%',
    padding: space[4],
    gap: 2,
    borderColor: surface.divider,
    borderBottomWidth: 2,
    borderRightWidth: 2,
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
  rowMid: { flex: 1, gap: 2 },
  rowEnd: { alignItems: 'flex-end', gap: 2 },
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
});
