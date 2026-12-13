import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useSession } from '@/features/session';
import { signTransaction } from '@/features/session/wallet';
import { apiPost } from '@/shared/lib/api';
import { formatCount, formatPct, formatSol, formatUsd } from '@/shared/lib/format';
import { color, motion, space } from '@/shared/theme';
import { Button, Sheet, Skeleton, Tappable, Text, TokenBadge, toast } from '@/shared/ui';
import { SwipeToConfirm } from '@/shared/ui/SwipeToConfirm';
import { useBalance, useMirraFee, useTokenInfo, useTokenSafety } from '../api';
import { safetyOf } from './SafetyCard';
import { useTradeSheet } from '../store';
import { useTracker } from '@/features/tracker/store';
import { SOL_IMAGE, SwapCard } from './SwapCard';
import { TradeProgress, type TradePhase, type TradeResult } from './TradeProgress';

const BUY_USD = [25, 50, 100, 250];
const SELL_PCT = [25, 50, 100];
const FEE_SOL = 0.000005;
type Step = 'amount' | 'review' | 'signing' | 'done';

const SwapOrder = z.object({ transaction: z.string(), requestId: z.string(), out: z.number(), priceImpactPct: z.number().nullable() });
const SwapResult = z.object({ ok: z.boolean(), signature: z.string().nullable(), error: z.string().nullable() });
const walletFail = { declined: 'Cancelled in wallet', no_wallet: 'No Solana wallet app found', failed: 'The wallet did not sign' } as const;

const clean = (s: string) => s.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

// Amount → review → swipe → live steps → check. Nothing is sent until the swipe.
export function TradeSheet() {
  const { token: target, side, priceUsd: given, quick, entry, share, close } = useTradeSheet();
  // Opened from a feed card: no price passed, so read it here.
  const info = useTokenInfo((given === null || entry) && target ? target.address : '');
  const priceUsd = given ?? info.data?.priceUsd ?? null;
  // How far the price moved since the followed wallet bought. Same supply as the feed's MC.
  const supply = info.data?.supply ?? null;
  const nowMc = supply && priceUsd ? priceUsd * supply : null;
  const late = side === 'buy' && entry && nowMc ? nowMc / entry.mcUsd - 1 : null;
  const tooLate = late !== null && entry?.maxLate != null && late > entry.maxLate;
  const wallet = useSession((s) => s.walletAddress);
  const SLIPPAGE = useSession((s) => s.slippage);
  const [token, setToken] = useState(target);
  const [step, setStep] = useState<Step>('amount');
  const [input, setInput] = useState('');
  const [touched, setTouched] = useState(false);
  const [ack, setAck] = useState(false);
  const [phase, setPhase] = useState<TradePhase>('route');
  const [result, setResult] = useState<TradeResult | null>(null);
  const qc = useQueryClient();

  useEffect(() => {
    if (target) {
      setToken(target);
      const q = quick !== null && !!wallet;
      setStep(q ? 'review' : 'amount');
      setInput(quick !== null ? String(quick) : '');
      setTouched(false);
      setAck(false);
      setResult(null);
    }
  }, [target, quick, wallet]);

  const bal = useBalance(wallet, token?.address ?? null);
  const buy = side === 'buy';
  const safetyQ = useTokenSafety(token?.address ?? '');
  const risk = safetyQ.data ? safetyOf(safetyQ.data) : null;
  const needAck = buy && risk?.level === 'danger';
  const feeBps = useMirraFee();

  // Buy: dollars in. Sell: token amount in.
  const solUsd = bal.data?.solUsd ?? null;
  const haveUsd = buy ? (bal.data && solUsd ? (bal.data.sol - FEE_SOL) * solUsd : null) : null;
  const haveQty = buy ? null : (bal.data?.qty ?? null);
  // Mirror exit: the share they sold is filled in until you change it.
  const amount = !touched && !buy && share !== null && haveQty ? String(+(haveQty * share).toFixed(6)) : input;
  const value = Number(amount) || 0;
  const payUsd = buy ? value : priceUsd ? value * priceUsd : null;
  const getQty = buy && priceUsd ? value / priceUsd : null;
  const over = value > 0 && (buy ? haveUsd !== null && value > haveUsd : haveQty !== null && value > haveQty);
  const empty = !buy && haveQty === 0;
  const error = !wallet ? null : empty ? `You hold no ${token?.symbol}` : over ? (buy ? 'More than your SOL balance' : `You only have ${formatCount(haveQty ?? 0)} ${token?.symbol}`) : null;
  const canReview = !!wallet && value > 0 && !error;

  // Jupiter builds the swap for this wallet, the wallet app signs it, Jupiter lands it.
  async function sign() {
    if (!token || !wallet) return;
    setStep('signing');
    setPhase('route');
    try {
      const all = !buy && haveQty !== null && value >= haveQty * 0.999;
      const order = await apiPost(
        '/swap/order',
        { side, mint: token.address, taker: wallet, slippageBps: Math.round(SLIPPAGE * 10_000), ...(buy ? { usd: value } : all ? { all: true } : { qty: value }) },
        SwapOrder,
      );
      setPhase('wallet');
      const s = await signTransaction(order.transaction);
      if ('fail' in s) {
        setStep('review');
        toast.error(walletFail[s.fail], s.fail === 'no_wallet' ? 'Trading needs the Android app and a Solana wallet.' : undefined);
        return;
      }
      setPhase('landing');
      const r = await apiPost('/swap/execute', { signedTransaction: s.signed, requestId: order.requestId }, SwapResult);
      if (!r.ok) {
        setStep('review');
        toast.error('Trade failed', r.error ?? undefined);
        return;
      }
      if (buy && entry?.copyOf) {
        useTracker.getState().recordCopy(entry.copyOf, value);
        if (order.out > 0) useTracker.getState().addCopy({ wallet: entry.copyOf, mint: token.address, symbol: token.symbol, imageUrl: token.imageUrl, usd: value, entryPrice: value / order.out });
      }
      if (!buy && all) useTracker.getState().closeCopies(token.address);
      qc.invalidateQueries({ queryKey: ['wallet', wallet] });
      setResult(
        buy
          ? { title: entry?.copyOf ? `Bought · copying ${entry.who}` : 'Bought', amount: `${formatCount(order.out)} ${token.symbol}`, sub: `for ${formatUsd(value)}`, signature: r.signature }
          : { title: 'Sold', amount: `${formatCount(value)} ${token.symbol}`, sub: `for ≈ ${formatSol(order.out)} SOL`, signature: r.signature },
      );
      setStep('done');
    } catch (e) {
      setStep('review');
      toast.error('Trade failed', e instanceof Error ? e.message : undefined);
    }
  }

  return (
    <Sheet open={!!target} onClose={close} label={`${buy ? 'Buy' : 'Sell'} ${token?.symbol ?? ''}`}>
      {token ? (
        <View style={{ gap: space[4] }}>
          {step !== 'done' ? (
            <View style={styles.row}>
              <TokenBadge symbol={token.symbol} imageUrl={token.imageUrl} size={40} />
              <View style={{ flex: 1 }}>
                <Text variant="title">
                  {step === 'amount' ? (buy ? 'Buy' : 'Sell') : step === 'review' ? 'Review' : buy ? 'Buying' : 'Selling'} {token.symbol}
                </Text>
                <Text variant="caption" tone="muted">
                  {priceUsd !== null ? `Price ${formatUsd(priceUsd)}` : 'Price unknown'}
                </Text>
                {late !== null && entry ? (
                  <Text variant="caption" tone={tooLate || late >= 0.25 ? 'down' : late <= -0.05 ? 'up' : 'secondary'}>
                    {Math.abs(late) < 0.05 ? `Near ${entry.who}'s entry` : `${formatPct(Math.abs(late))} ${late > 0 ? 'above' : 'below'} ${entry.who}'s entry`}
                    {tooLate ? ' · over your limit' : ''}
                  </Text>
                ) : null}
              </View>
            </View>
          ) : null}

          {step === 'amount' ? (
            <Animated.View entering={motion.fadeIn} style={{ gap: space[3] }}>
              <View style={styles.inputBox}>
                {buy ? <Text style={styles.input}>$</Text> : null}
                <TextInput
                  value={amount}
                  onChangeText={(t) => {
                    setTouched(true);
                    setInput(clean(t));
                  }}
                  placeholder="0"
                  placeholderTextColor={color.text.disabled}
                  keyboardType="decimal-pad"
                  style={[styles.input, { flex: 1, minWidth: 0 }]}
                  accessibilityLabel={buy ? 'Amount in dollars' : `Amount of ${token.symbol}`}
                />
                {!buy ? (
                  <Text variant="bodyStrong" tone="muted">
                    {token.symbol}
                  </Text>
                ) : null}
              </View>

              <View style={styles.balance}>
                {!wallet ? (
                  <Text variant="caption" tone="muted">
                    No wallet connected
                  </Text>
                ) : bal.isPending ? (
                  <Skeleton width={140} height={14} />
                ) : bal.isError ? (
                  <Text variant="caption" tone="down">
                    Could not read your balance
                  </Text>
                ) : (
                  <Text variant="caption" tone="muted">
                    {buy
                      ? `You have ${formatSol(bal.data.sol)} SOL${haveUsd !== null ? ` (${formatUsd(Math.max(0, haveUsd))})` : ''}`
                      : `You have ${formatCount(bal.data.qty)} ${token.symbol}${priceUsd ? ` (${formatUsd(bal.data.qty * priceUsd)})` : ''}`}
                  </Text>
                )}
                <Text variant="caption" tone="muted">
                  {buy ? (getQty !== null && value > 0 ? `≈ ${formatCount(getQty)} ${token.symbol}` : '') : payUsd !== null && value > 0 ? `≈ ${formatUsd(payUsd)}` : ''}
                </Text>
              </View>

              <View style={styles.presets}>
                {(buy ? BUY_USD : SELL_PCT).map((p) => {
                  const fill = buy ? String(p) : haveQty ? String(+((haveQty * p) / 100).toFixed(6)) : '';
                  const on = amount !== '' && amount === fill;
                  return (
                    <Tappable
                      key={p}
                      style={[styles.preset, on && styles.presetOn]}
                      hoverColor={on ? color.text.primary : color.bg.raised}
                      disabled={!buy && !haveQty}
                      accessibilityRole="button"
                      onPress={() => {
                        setTouched(true);
                        setInput(fill);
                      }}
                    >
                      <Text variant="numberSm" style={{ color: on ? color.bg.base : color.text.primary }}>
                        {buy ? `$${p}` : p === 100 ? 'Max' : `${p}%`}
                      </Text>
                    </Tappable>
                  );
                })}
              </View>

              {error ? (
                <Text variant="caption" tone="down">
                  {error}
                </Text>
              ) : null}

              {wallet ? (
                <Button label="Review" full disabled={!canReview} style={styles.btn} onPress={() => setStep('review')} />
              ) : (
                <Button
                  label="Connect wallet"
                  full
                  style={styles.btn}
                  onPress={() => {
                    close();
                    router.push('/connect');
                  }}
                />
              )}
            </Animated.View>
          ) : step === 'review' ? (
            <Animated.View entering={motion.fadeIn} style={{ gap: space[4] }}>
              <SwapCard
                pay={
                  buy
                    ? { label: 'You pay', amount: formatUsd(value), sub: solUsd ? `${formatSol(value / solUsd)} SOL` : undefined, symbol: 'SOL', imageUrl: SOL_IMAGE }
                    : { label: 'You sell', amount: formatCount(value), sub: payUsd !== null ? `≈ ${formatUsd(payUsd)}` : undefined, symbol: token.symbol, imageUrl: token.imageUrl }
                }
                get={
                  buy
                    ? { label: 'You get about', amount: formatCount(getQty ?? 0), sub: `At least ${formatCount((getQty ?? 0) * (1 - SLIPPAGE))}`, symbol: token.symbol, imageUrl: token.imageUrl }
                    : {
                        label: 'You get about',
                        amount: payUsd !== null && solUsd ? formatSol(payUsd / solUsd) : '—',
                        sub: payUsd !== null ? `At least ${formatUsd(payUsd * (1 - SLIPPAGE))}` : undefined,
                        symbol: 'SOL',
                        imageUrl: SOL_IMAGE,
                      }
                }
              />
              <View style={styles.summary}>
                <Line label="Slippage" value={`${SLIPPAGE * 100}%`} />
                <Line label="Network fee" value={`${FEE_SOL} SOL`} />
                <Line label="Route" value="Jupiter" />
                <Line label="Mirra fee" value={feeBps === null ? '—' : feeBps > 0 ? `${+(feeBps / 100).toFixed(2)}%${buy ? ` · ${formatUsd((value * feeBps) / 10_000)}` : ''}` : 'None'} />
                {late !== null ? <Line label="vs their entry" value={`${late >= 0 ? '+' : '−'}${formatPct(Math.abs(late))}`} tone={late >= 0.25 ? 'down' : undefined} /> : null}
                {risk ? <Line label="Safety" value={risk.level === 'safe' ? 'No red flags' : risk.level === 'caution' ? 'Be careful' : 'High risk'} tone={risk.level === 'safe' ? undefined : 'down'} /> : null}
              </View>
              {needAck ? (
                <Tappable style={styles.ack} accessibilityRole="checkbox" accessibilityState={{ checked: ack }} onPress={() => setAck((v) => !v)}>
                  <View style={[styles.box, ack && styles.boxOn]} />
                  <Text variant="caption" tone="secondary" style={{ flex: 1 }}>
                    I understand the risk: {risk?.reasons.slice(0, 2).join(', ').toLowerCase()}.
                  </Text>
                </Tappable>
              ) : null}
              <SwipeToConfirm label={buy ? `Swipe to buy ${token.symbol}` : `Swipe to sell ${token.symbol}`} disabled={needAck && !ack} onConfirm={sign} />
              <Tappable style={styles.back} accessibilityRole="button" onPress={() => setStep('amount')}>
                <Text variant="caption" tone="muted">
                  Back
                </Text>
              </Tappable>
            </Animated.View>
          ) : (
            <Animated.View entering={motion.fadeIn}>
              <TradeProgress phase={phase} result={step === 'done' ? result : null} onDone={close} />
            </Animated.View>
          )}
        </View>
      ) : null}
    </Sheet>
  );
}

function Line({ label, value, tone }: { label: string; value: string; tone?: 'down' }) {
  return (
    <View style={styles.line}>
      <Text variant="caption" tone="muted">
        {label}
      </Text>
      <Text variant="caption" tone={tone}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  inputBox: { flexDirection: 'row', alignItems: 'center', gap: space[1], paddingHorizontal: space[4], paddingVertical: space[3], backgroundColor: color.bg.base },
  input: { fontFamily: 'Switzer-Light', fontSize: 34, lineHeight: 42, color: color.text.primary, padding: 0, outlineStyle: 'none' } as object,
  balance: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 16 },
  presets: { flexDirection: 'row', gap: 2 },
  preset: { flex: 1, alignItems: 'center', paddingVertical: space[3], backgroundColor: color.bg.base },
  presetOn: { backgroundColor: color.text.primary },
  btn: { minHeight: 52 },
  summary: { backgroundColor: color.bg.base, paddingHorizontal: space[4], paddingVertical: space[2] },
  ack: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[3], backgroundColor: color.bg.base },
  box: { width: 18, height: 18, borderWidth: 1.5, borderColor: color.text.primary, borderRadius: 5 },
  boxOn: { backgroundColor: color.text.primary },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: space[2] },
  back: { alignSelf: 'center', paddingVertical: space[1], paddingHorizontal: space[4] },
});
