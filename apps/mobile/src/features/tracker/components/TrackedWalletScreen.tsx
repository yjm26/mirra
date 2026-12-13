import { useState } from 'react';
import { Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Bell, BellOff, ChevronDown, ChevronRight, ChevronUp, ShieldCheck, SlidersHorizontal } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { useWalletProfile } from '@/features/wallet-profile';
import { openWallet } from '@/features/wallet-profile/open';
import { formatPct, formatSignedUsd, shortAddress } from '@/shared/lib/format';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Avatar, Button, Choice, Field, Header, Screen, Tappable, Text, toast } from '@/shared/ui';
import { copySize, money, rulesSummary } from '../copy';
import { PRESETS, presetOf, useCopyRules, useTracker, useWalletLabel, type CopyRules } from '../store';

const usd = (v: number | null) => (v === null ? 'No limit' : money(v));
const pct = (v: number | null) => (v === null ? 'Off' : `${Math.round(v * 100)}%`);

const PRESET_CARDS = [
  { id: 'safe', title: 'Safe', size: '$25', meta: '10% late · 2x TP' },
  { id: 'balanced', title: 'Balanced', size: '$50', meta: '25% late · 3x TP' },
  { id: 'degen', title: 'Degen', size: '$100', meta: '50% late · 10x TP' },
] as const;

// Tracked wallet & copy-trade configuration: live wallet stats, one-tap presets, live preview, collapsible guardrails.
export function TrackedWalletScreen({ address }: { address: string }) {
  const { followed, followMany, toggleFollow, muted, toggleMute } = useSession();
  const { setLabel, setRules, forget } = useTracker();
  const label = useWalletLabel(address);
  const r = useCopyRules(address);
  const preset = presetOf(r);
  const profile = useWalletProfile(address);
  const [name, setName] = useState(label ?? '');
  const [showAdvanced, setShowAdvanced] = useState(false);

  const tracked = followed.includes(address);
  const isMuted = muted.includes(address);
  const st = profile.data?.stats['7d'];
  const pnl = st?.realizedUsd ?? null;

  const set = (patch: Partial<CopyRules>) => {
    if (!tracked) followMany([address]);
    setRules(address, patch);
  };

  const filterSummary = [
    r.minTheirUsd > 0 ? `Min ${money(r.minTheirUsd)}` : null,
    r.maxLate !== null ? `Late ${Math.round(r.maxLate * 100)}%` : null,
    r.maxMcUsd !== null ? `Max MC ${money(r.maxMcUsd)}` : null,
    r.dailyUsd !== null ? `Cap ${money(r.dailyUsd)}/d` : null,
  ]
    .filter(Boolean)
    .join(' · ') || 'No entry filters active';

  return (
    <Screen>
      <Header title={label ?? shortAddress(address)} back />

      {/* Wallet identity + 7d performance snapshot */}
      <View style={styles.card}>
        <Tappable style={styles.idRow} hoverColor={color.bg.raised} onPress={() => openWallet(address)} accessibilityRole="link">
          <Avatar seed={address} size={46} />
          <View style={styles.idMid}>
            <Text style={styles.idName} numberOfLines={1}>
              {label ?? shortAddress(address)}
            </Text>
            <Text variant="caption" tone="muted" numberOfLines={1}>
              {shortAddress(address)}
              {st ? ` · ${st.winRate !== null ? `${formatPct(st.winRate)} win` : `${st.trades} trades`}` : ''}
            </Text>
          </View>
          <View style={styles.idRight}>
            {pnl !== null ? (
              <Text style={[styles.idPnl, { color: pnl > 0 ? color.pnl.up : pnl < 0 ? color.pnl.down : color.text.muted }]}>
                {formatSignedUsd(pnl, true)}
              </Text>
            ) : null}
            <Text variant="caption" tone="muted" style={{ fontSize: 11 }}>
              7d realized
            </Text>
          </View>
          <ChevronRight size={16} color={color.text.muted} strokeWidth={1.75} />
        </Tappable>

        <View style={styles.idDivider} />

        {/* Inline nickname + alerts */}
        <View style={styles.inlineTools}>
          <TextInput
            value={name}
            onChangeText={setName}
            maxLength={24}
            placeholder="Add nickname…"
            placeholderTextColor={color.text.muted}
            style={styles.nameInput}
            accessibilityLabel="Wallet nickname"
          />
          {name.trim() !== (label ?? '') ? (
            <Pressable
              style={styles.savePill}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setLabel(address, name);
                toast.ok('Saved');
              }}
            >
              <Text style={styles.saveText}>Save</Text>
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: !isMuted }}
            accessibilityLabel={isMuted ? 'Enable alerts' : 'Mute alerts'}
            style={[styles.alertBtn, !isMuted && styles.alertBtnOn]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              toggleMute(address);
            }}
          >
            {isMuted ? (
              <BellOff size={15} color={color.text.muted} strokeWidth={2} />
            ) : (
              <Bell size={15} color={color.text.primary} strokeWidth={2} />
            )}
          </Pressable>
        </View>
      </View>

      {/* Master Copy-Trading Card */}
      <View style={styles.card}>
        <View style={styles.masterRow}>
          <View style={{ flex: 1, gap: 3 }}>
            <View style={styles.masterTitleRow}>
              <Text style={styles.masterTitle}>Copy trading</Text>
              <View style={[styles.statusDot, { backgroundColor: r.on ? color.pnl.up : color.text.disabled }]} />
            </View>
            <Text variant="caption" tone="muted">
              {r.on ? rulesSummary(r) : 'Mirra queues matching trades. You sign each one in your wallet.'}
            </Text>
          </View>
          <Switch
            value={r.on}
            onValueChange={(on) => {
              Haptics.selectionAsync().catch(() => {});
              set({ on });
            }}
            trackColor={{ false: color.bg.raised, true: color.pnl.up }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>

      {r.on ? (
        <View style={{ gap: space[4] }}>
          {/* One-tap Preset Cards */}
          <View style={{ gap: space[2] }}>
            <Text variant="label" tone="muted">
              QUICK PRESET
            </Text>
            <View style={styles.presetGrid}>
              {PRESET_CARDS.map((p) => {
                const on = preset === p.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      set(PRESETS[p.id]);
                    }}
                    style={[styles.presetCard, on && styles.presetCardOn]}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                  >
                    <Text style={[styles.presetTitle, on && styles.presetTitleOn]}>{p.title}</Text>
                    <Text style={[styles.presetSize, on && styles.presetSizeOn]}>{p.size}</Text>
                    <Text style={[styles.presetMeta, on && styles.presetMetaOn]} numberOfLines={1}>
                      {p.meta}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Buy Size + Live Simulation Preview */}
          <View style={styles.cardPad}>
            <Field title="BUY SIZE">
              <Choice
                value={r.mode}
                options={['fixed', 'match'] as const}
                label={(v) => (v === 'fixed' ? 'Fixed USD' : 'Match %')}
                onChange={(mode) => set({ mode })}
              />
              {r.mode === 'fixed' ? (
                <Choice value={r.fixedUsd} options={[10, 25, 50, 100, 250] as const} label={(v) => `$${v}`} onChange={(fixedUsd) => set({ fixedUsd })} />
              ) : (
                <>
                  <Choice value={r.matchPct} options={[0.01, 0.05, 0.1, 0.25] as const} label={(v) => `${v * 100}%`} onChange={(matchPct) => set({ matchPct })} />
                  <Text variant="caption" tone="muted">
                    Max per trade
                  </Text>
                  <Choice value={r.maxUsd} options={[100, 250, 500, 1000] as const} label={(v) => money(v)} onChange={(maxUsd) => set({ maxUsd })} />
                </>
              )}
            </Field>

            <View style={styles.simStrip}>
              <Text variant="caption" tone="muted">
                Preview: Their $2K buy
              </Text>
              <Text style={styles.simVal}>You buy {money(copySize(r, 2000))}</Text>
            </View>
          </View>

          {/* Exit Strategy: Mirror Sell + Take Profit + Stop Loss */}
          <View style={styles.cardPad}>
            <Field
              title="WHEN THEY SELL (MIRROR EXIT)"
              hint={
                r.sells === 'all'
                  ? 'Queue a full sell the moment they exit.'
                  : r.sells === 'same'
                    ? 'Mirror the same % they sell.'
                    : 'Ignore their sells and manage exits yourself.'
              }
            >
              <Choice
                value={r.sells}
                options={['same', 'all', 'keep'] as const}
                label={(v) => (v === 'same' ? 'Mirror %' : v === 'all' ? 'Exit all' : 'Hold')}
                onChange={(sells) => set({ sells })}
              />
            </Field>

            <Field title="TAKE PROFIT TARGET">
              <Choice
                value={r.tp}
                options={[0.5, 1, 2, 9, null] as const}
                label={(v) => (v === null ? 'Off' : `${v + 1}x`)}
                onChange={(tp) => set({ tp })}
              />
            </Field>

            <Field title="STOP LOSS LIMIT">
              <Choice
                value={r.sl}
                options={[0.2, 0.3, 0.5, null] as const}
                label={(v) => (v === null ? 'Off' : `−${v * 100}%`)}
                onChange={(sl) => set({ sl })}
              />
            </Field>
          </View>

          {/* Collapsible Entry Filters & Daily Cap */}
          <View style={styles.card}>
            <Tappable
              style={styles.accordionHead}
              hoverColor={color.bg.raised}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setShowAdvanced((v) => !v);
              }}
              accessibilityRole="button"
            >
              <ShieldCheck size={18} color={color.text.primary} strokeWidth={1.85} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.accTitle}>Entry filters &amp; daily cap</Text>
                <Text variant="caption" tone="muted" numberOfLines={1}>
                  {filterSummary}
                </Text>
              </View>
              {showAdvanced ? (
                <ChevronUp size={18} color={color.text.muted} />
              ) : (
                <ChevronDown size={18} color={color.text.muted} />
              )}
            </Tappable>

            {showAdvanced ? (
              <View style={styles.accordionBody}>
                <Field title="ONLY COPY BUYS OVER">
                  <Choice value={r.minTheirUsd} options={[0, 100, 500, 1000] as const} label={(v) => (v === 0 ? 'Any' : money(v))} onChange={(minTheirUsd) => set({ minTheirUsd })} />
                </Field>

                <Field title="LATE ENTRY WARNING">
                  <Choice value={r.maxLate} options={[0.1, 0.25, 0.5, null] as const} label={pct} onChange={(maxLate) => set({ maxLate })} />
                </Field>

                <Field title="SKIP TOKENS WITH MC OVER">
                  <Choice value={r.maxMcUsd} options={[1e6, 1e7, 1e8, null] as const} label={usd} onChange={(maxMcUsd) => set({ maxMcUsd })} />
                </Field>

                <Field title="DAILY SPEND CAP">
                  <Choice value={r.dailyUsd} options={[100, 500, 1000, null] as const} label={usd} onChange={(dailyUsd) => set({ dailyUsd })} />
                </Field>

                <Tappable style={styles.slipRow} hoverColor={color.bg.raised} onPress={() => router.push('/settings/trading')}>
                  <SlidersHorizontal size={15} color={color.text.muted} strokeWidth={1.85} />
                  <Text variant="caption" tone="secondary" style={{ flex: 1 }}>
                    Slippage &amp; quick-buy settings
                  </Text>
                  <ChevronRight size={15} color={color.text.muted} />
                </Tappable>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}

      <View style={styles.footerAction}>
        {r.on ? (
          <Button
            label="View copy signals"
            full
            onPress={() => router.replace({ pathname: '/tracker', params: { tab: 'copy' } })}
          />
        ) : null}
        {tracked ? (
          <Button
            label="Stop tracking wallet"
            variant="danger"
            full
            onPress={() => {
              toggleFollow(address);
              forget(address);
              router.back();
            }}
          />
        ) : (
          <Button label="Track this wallet" full onPress={() => followMany([address])} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  cardPad: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: space[4],
    gap: space[4],
  },
  idRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4] },
  idMid: { flex: 1, gap: 2, minWidth: 0 },
  idName: { fontFamily: fontFamily.display, fontSize: 16, color: color.text.primary, letterSpacing: -0.2 },
  idRight: { alignItems: 'flex-end', gap: 1 },
  idPnl: { fontFamily: fontFamily.display, fontSize: 15, fontVariant: ['tabular-nums'] },
  idDivider: { height: StyleSheet.hairlineWidth, backgroundColor: color.border.hairline },
  inlineTools: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingHorizontal: space[4], paddingVertical: space[2] + 2 },
  nameInput: {
    flex: 1,
    height: 36,
    color: color.text.primary,
    fontFamily: fontFamily.regular,
    fontSize: 14,
  },
  savePill: {
    height: 30,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: color.accent.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontFamily: fontFamily.display, fontSize: 12, color: color.accent.on },
  alertBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border.hairline,
    backgroundColor: color.bg.base,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBtnOn: { backgroundColor: color.bg.raised },

  masterRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4] },
  masterTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  masterTitle: { fontFamily: fontFamily.display, fontSize: 16, color: color.text.primary },
  statusDot: { width: 7, height: 7, borderRadius: 4 },

  presetGrid: { flexDirection: 'row', gap: space[2] },
  presetCard: {
    flex: 1,
    backgroundColor: color.bg.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: space[3],
    gap: 3,
  },
  presetCardOn: {
    backgroundColor: color.accent.fill,
    borderColor: color.accent.fill,
  },
  presetTitle: { fontFamily: fontFamily.medium, fontSize: 12, color: color.text.muted },
  presetTitleOn: { color: color.accent.on, opacity: 0.72 },
  presetSize: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 24, color: color.text.primary, fontVariant: ['tabular-nums'], letterSpacing: -0.5 },
  presetSizeOn: { color: color.accent.on },
  presetMeta: { fontFamily: fontFamily.regular, fontSize: 11, color: color.text.muted },
  presetMetaOn: { color: color.accent.on, opacity: 0.75 },

  simStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: color.bg.base,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border.hairline,
    paddingHorizontal: space[3],
    paddingVertical: space[2] + 2,
  },
  simVal: { fontFamily: fontFamily.display, fontSize: 13, color: color.pnl.up, fontVariant: ['tabular-nums'] },

  accordionHead: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4] },
  accTitle: { fontFamily: fontFamily.display, fontSize: 15, color: color.text.primary },
  accordionBody: {
    padding: space[4],
    paddingTop: space[3],
    gap: space[4],
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border.hairline,
  },
  slipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingVertical: space[2],
    paddingHorizontal: space[2],
    borderRadius: radius.sm,
  },
  footerAction: { marginTop: space[2], gap: space[2] },
});
