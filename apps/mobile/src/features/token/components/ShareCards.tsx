import { useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { WalletProfile } from '@/features/wallet-profile/schema';
import { formatDuration, shortAddress } from '@/shared/lib/format';
import { fontFamily } from '@/shared/theme';
import { Avatar, MirraMark, Text, TokenBadge } from '@/shared/ui';
import type { WalletToken } from '../api';

export type CardTone = 'white' | 'black';
export type ShareRange = '24h' | '7d' | '30d' | 'all';

// Fixed colours, so the image looks the same in light or dark app theme.
const TONES = {
  white: { card: '#FFFFFF', ink: '#0A0B0D', sec: '#4A4D57', muted: '#7C808D', hair: 'rgba(10,11,13,0.08)', raised: '#EBEBEF', up: '#0D9F5C', down: '#DC2F3B' },
  black: { card: '#0A0B0D', ink: '#F5F6F8', sec: '#B0B5BF', muted: '#717784', hair: 'rgba(255,255,255,0.09)', raised: '#1E2127', up: '#1CD468', down: '#F04752' },
} as const;
type Tone = (typeof TONES)[CardTone];
// Profile card: black header in both tones; the black tone's list sits on dark grey.
const LIST_BLACK = '#121417';

const money = (v: number) => '$' + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 });
const signed = (v: number) => (v >= 0 ? '+' : '−') + money(v);
const pct = (v: number) => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toLocaleString('en-US', { maximumFractionDigits: 1 }) + '%';
const day = (ts: number) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const RANGE_LABEL: Record<ShareRange, string> = { '24h': '24h', '7d': '7d', '30d': '30d', all: 'All time' };

// Card text ignores the phone's font size, so the image never reflows.
function T(props: ComponentProps<typeof Text>) {
  return <Text allowFontScaling={false} {...props} />;
}

function Lockup({ size, fill }: { size: number; fill: string }) {
  return (
    <View style={styles.lockup}>
      <MirraMark size={size * 0.9} fill={fill} />
      <T style={{ fontFamily: fontFamily.display, fontSize: size, lineHeight: size * 1.2, letterSpacing: -size * 0.02, color: fill }}>Mirra</T>
    </View>
  );
}

function Credit({ ts, c }: { ts: number; c: Tone }) {
  return <T style={[styles.tiny, { color: c.muted }]}>{day(ts)} · Data by CoinGecko</T>;
}

// ---------- PnL card: one wallet's trade on one token, with each fill on a market-cap line.

type Fill = WalletToken['trades'][number];

function TradeChart({ fills, width, height, c, sellColor }: { fills: Fill[]; width: number; height: number; c: Tone; sellColor: string }) {
  const pts = fills.filter((f): f is Fill & { mcUsd: number } => f.mcUsd !== null && f.mcUsd > 0).sort((a, b) => a.at - b.at);
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last || pts.length < 2 || width === 0) return <View style={{ height }} />;
  const t0 = first.at;
  const span = last.at - t0 || 1;
  const mcs = pts.map((p) => p.mcUsd);
  const lo = Math.min(...mcs) * 0.8;
  const hi = Math.max(...mcs) * 1.05;
  const x = (at: number) => 6 + ((at - t0) / span) * (width - 12);
  const y = (mc: number) => height - 6 - ((mc - lo) / (hi - lo || 1)) * (height - 12);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.at).toFixed(1)} ${y(p.mcUsd).toFixed(1)}`).join('');
  const buys = pts.filter((p) => p.side === 'buy');
  const spent = buys.reduce((s, p) => s + p.usd, 0);
  const entry = spent > 0 ? buys.reduce((s, p) => s + p.usd * p.mcUsd, 0) / spent : null;
  return (
    <Svg width={width} height={height}>
      {entry !== null ? <Line x1={0} x2={width} y1={y(entry)} y2={y(entry)} stroke={c.hair} strokeWidth={1.5} strokeDasharray="3 4" /> : null}
      <Path d={line} fill="none" stroke={c.ink} strokeWidth={2} strokeLinejoin="round" />
      {pts.map((p) => (
        <Circle key={p.id + p.side} cx={x(p.at)} cy={y(p.mcUsd)} r={3.5} fill={p.side === 'buy' ? c.ink : sellColor} stroke={c.card} strokeWidth={1.5} />
      ))}
    </Svg>
  );
}

export function TradeShareCard({ wallet, d, tone, at }: { wallet: string; d: WalletToken; tone: CardTone; at: number }) {
  const c = TONES[tone];
  const [w, setW] = useState(0);
  const p = d.position;
  if (!p) return null;
  const pnl = p.pnlUsd >= 0 ? c.up : c.down;
  const times = d.trades.map((t) => t.at);
  const first = times.length ? Math.min(...times) : null;
  const last = times.length ? Math.max(...times) : at;
  const held = first !== null ? formatDuration(((p.open ? at : last) - first) / 60_000) : null;
  return (
    <View style={[styles.card, styles.pad, styles.spread, { backgroundColor: c.card, borderColor: c.hair }]}>
      <View style={styles.row}>
        <View style={styles.tok}>
          <TokenBadge symbol={d.token.symbol} imageUrl={d.token.imageUrl} size={40} />
          <View style={{ flexShrink: 1 }}>
            <T style={[styles.sym, { color: c.ink }]} numberOfLines={1}>
              ${d.token.symbol}
            </T>
            <T style={[styles.lbl, { color: c.muted }]} numberOfLines={1}>
              {d.token.name}
            </T>
          </View>
        </View>
        <Lockup size={18} fill={c.ink} />
      </View>

      <View>
        <T style={[styles.hero, { color: pnl }]} numberOfLines={1} adjustsFontSizeToFit>
          {p.roi !== null ? pct(p.roi) : signed(p.pnlUsd)}
        </T>
        <T style={[styles.subline, { color: c.ink }]}>
          {p.roi !== null ? signed(p.pnlUsd) : ''}
          <T style={{ color: c.muted, fontFamily: fontFamily.regular }}>
            {p.roi !== null ? ' ' : ''}on {money(p.investedUsd)}
          </T>
        </T>
      </View>

      <View onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
        <TradeChart fills={d.trades} width={w} height={112} c={c} sellColor={pnl} />
        <View style={[styles.row, { marginTop: 8 }]}>
          <View style={[styles.tok, { gap: 12 }]}>
            <Key label="Buy" dot={c.ink} c={c} />
            <Key label="Sell" dot={pnl} c={c} />
          </View>
          {held ? <T style={[styles.lbl, { color: c.muted }]}>{p.open ? `Holding ${held}` : `Held ${held}`}</T> : null}
        </View>
      </View>

      <View style={[styles.row, styles.foot, { borderTopColor: c.hair }]}>
        <View style={[styles.tok, { gap: 7 }]}>
          <Avatar seed={wallet} size={20} bg={c.raised} fg={c.ink} />
          <T style={[styles.addr, { color: c.sec }]}>{shortAddress(wallet)}</T>
        </View>
        <Credit ts={p.open ? at : last} c={c} />
      </View>
    </View>
  );
}

function Key({ label, dot, c }: { label: string; dot: string; c: Tone }) {
  return (
    <View style={[styles.tok, { gap: 5 }]}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} />
      <T style={[styles.lbl, { color: c.sec }]}>{label}</T>
    </View>
  );
}

// ---------- Profile card: who, realized PnL for the range, best three trades.

export function ProfileShareCard({ wallet, title, profile, range, tone, at }: { wallet: string; title?: string; profile: WalletProfile; range: ShareRange; tone: CardTone; at: number }) {
  const c = TONES[tone];
  const head = TONES.black;
  const s = profile.stats[range] ?? profile.stats['30d'];
  const tags = profile.tags.filter((t) => t.id !== 'bot').slice(0, 3).map((t) => t.label);
  const best = profile.topTokens.filter((t) => t.pnlUsd > 0).sort((a, b) => b.pnlUsd - a.pnlUsd).slice(0, 3);
  const line = [`Realized · ${RANGE_LABEL[range]}`, s.winRate !== null ? `${(s.winRate * 100).toFixed(1)}% win rate` : `${s.trades.toLocaleString('en-US')} trades`].join(' · ');
  return (
    <View style={[styles.card, { backgroundColor: tone === 'white' ? c.card : LIST_BLACK, borderColor: c.hair }]}>
      <View style={[styles.pad, styles.profHead, { backgroundColor: head.card }]}>
        <View style={[styles.tok, { gap: 12 }]}>
          <Avatar seed={wallet} size={44} bg={head.raised} fg={head.ink} />
          <View style={{ flexShrink: 1 }}>
            <T style={[styles.name, { color: head.ink }]} numberOfLines={1}>
              {title ?? shortAddress(wallet)}
            </T>
            {tags.length ? (
              <T style={[styles.lbl, { color: head.muted }]} numberOfLines={1}>
                {tags.join(' · ')}
              </T>
            ) : null}
          </View>
        </View>
        <View>
          <T style={[styles.profPnl, { color: s.realizedUsd >= 0 ? head.up : head.down }]} numberOfLines={1} adjustsFontSizeToFit>
            {signed(s.realizedUsd)}
          </T>
          <T style={[styles.lbl, { color: head.muted, marginTop: 6 }]}>{line}</T>
        </View>
      </View>

      <View style={[styles.pad, styles.profList]}>
        <View>
          <T style={[styles.lbl, { color: c.muted, marginBottom: 4 }]}>Best trades</T>
          {best.length ? (
            best.map((t, i) => (
              <View key={t.token.address} style={[styles.row, styles.bestRow, i > 0 && { borderTopWidth: 1, borderTopColor: c.hair }]}>
                <View style={[styles.tok, { flexShrink: 1 }]}>
                  <TokenBadge symbol={t.token.symbol} imageUrl={t.token.imageUrl} size={30} />
                  <T style={[styles.bestSym, { color: c.ink }]} numberOfLines={1}>
                    ${t.token.symbol}
                  </T>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <T style={[styles.bestSym, { color: c.ink }]}>{signed(t.pnlUsd)}</T>
                  {t.roi !== null ? <T style={[styles.lbl, { color: c.up, fontSize: 12, lineHeight: 16 }]}>{pct(t.roi)}</T> : null}
                </View>
              </View>
            ))
          ) : (
            <T style={[styles.lbl, { color: c.sec, paddingVertical: 9 }]}>No winning trades yet</T>
          )}
        </View>
        <View style={styles.row}>
          <Credit ts={at} c={c} />
          <Lockup size={14} fill={c.ink} />
        </View>
      </View>
    </View>
  );
}

// ---------- Wallet card: someone else's wallet to watch, with a link to open it in Mirra.

export function WalletShareCard({ wallet, title, profile, tone, at }: { wallet: string; title?: string; profile: WalletProfile; tone: CardTone; at: number }) {
  const c = TONES[tone];
  const head = TONES.black;
  const s = profile.stats['30d'];
  const tags = profile.tags.filter((t) => t.id !== 'bot').slice(0, 3).map((t) => t.label);
  const facts: { k: string; v: string; tint?: string }[] = [
    { k: 'Realized · 30d', v: signed(s.realizedUsd), tint: s.realizedUsd > 0 ? c.up : s.realizedUsd < 0 ? c.down : undefined },
    { k: 'Win rate', v: s.winRate !== null ? `${Math.round(s.winRate * 100)}%` : '—' },
    { k: 'Trades · 30d', v: s.trades.toLocaleString('en-US') },
    { k: 'Copy score', v: profile.copyScore !== null ? String(Math.round(profile.copyScore)) : '—' },
  ];
  return (
    <View style={[styles.card, { backgroundColor: tone === 'white' ? c.card : LIST_BLACK, borderColor: c.hair }]}>
      <View style={[styles.pad, styles.walletHead, { backgroundColor: head.card }]}>
        <View style={styles.row}>
          <T style={[styles.kicker, { color: head.muted }]}>Wallet to watch</T>
          <Lockup size={14} fill={head.ink} />
        </View>
        <View style={[styles.tok, { gap: 14 }]}>
          <Avatar seed={wallet} size={56} bg={head.raised} fg={head.ink} />
          <View style={{ flexShrink: 1 }}>
            <T style={[styles.walletName, { color: head.ink }]} numberOfLines={1}>
              {title ?? shortAddress(wallet)}
            </T>
            <T style={[styles.lbl, { color: head.muted }]} numberOfLines={1}>
              {tags.length ? tags.join(' · ') : 'Solana wallet'}
            </T>
          </View>
        </View>
      </View>

      <View style={[styles.pad, styles.walletBody]}>
        <View style={styles.grid}>
          {facts.map((f, i) => (
            <View key={f.k} style={[styles.cell, { borderColor: c.hair }, i % 2 === 1 && styles.cellRight, i >= 2 && styles.cellLow]}>
              <T style={[styles.lbl, { color: c.muted }]}>{f.k}</T>
              <T style={[styles.cellVal, { color: f.tint ?? c.ink }]} numberOfLines={1} adjustsFontSizeToFit>
                {f.v}
              </T>
            </View>
          ))}
        </View>
        <View style={[styles.foot, { borderTopColor: c.hair, gap: 4 }]}>
          <View style={styles.row}>
            <T style={[styles.addr, { color: c.ink }]}>Open in Mirra</T>
            <T style={[styles.addr, { color: c.sec }]}>usemirra.xyz/wallet</T>
          </View>
          <Credit ts={at} c={c} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', aspectRatio: 4 / 5, borderRadius: 28, overflow: 'hidden', borderWidth: 1 },
  pad: { padding: 24 },
  spread: { justifyContent: 'space-between' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tok: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lockup: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  sym: { fontFamily: fontFamily.display, fontSize: 17, lineHeight: 22 },
  lbl: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
  tiny: { fontFamily: fontFamily.regular, fontSize: 11, lineHeight: 14 },
  addr: { fontFamily: fontFamily.medium, fontSize: 13, lineHeight: 18 },
  hero: { fontFamily: fontFamily.display, fontSize: 60, lineHeight: 66, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  subline: { fontFamily: fontFamily.medium, fontSize: 16, lineHeight: 22, marginTop: 6, fontVariant: ['tabular-nums'] },
  foot: { borderTopWidth: 1, paddingTop: 14 },
  name: { fontFamily: fontFamily.display, fontSize: 18, lineHeight: 24 },
  profHead: { flex: 38, justifyContent: 'space-between' },
  profPnl: { fontFamily: fontFamily.display, fontSize: 44, lineHeight: 50, letterSpacing: -1.4, fontVariant: ['tabular-nums'] },
  profList: { flex: 62, justifyContent: 'space-between', paddingTop: 16 },
  bestRow: { paddingVertical: 8 },
  bestSym: { fontFamily: fontFamily.display, fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] },
  kicker: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 16, letterSpacing: 0.8, textTransform: 'uppercase' },
  walletHead: { flex: 40, justifyContent: 'space-between' },
  walletName: { fontFamily: fontFamily.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.4 },
  walletBody: { flex: 60, justifyContent: 'space-between', paddingTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '50%', paddingVertical: 12, gap: 2 },
  cellRight: { borderLeftWidth: 1, paddingLeft: 16 },
  cellLow: { borderTopWidth: 1 },
  cellVal: { fontFamily: fontFamily.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
});
