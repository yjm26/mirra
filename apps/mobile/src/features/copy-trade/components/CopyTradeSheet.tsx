import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Check, ShieldAlert, X } from 'lucide-react-native';
import { Button, Divider, PnlText, SafetyBadge, Sheet, Text, TokenBadge } from '@/shared/ui';
import { formatUsd, shortAddress } from '@/shared/lib/format';
import { color, motion, radius, space } from '@/shared/theme';
import { useCopyTarget } from '../store';

type Step = 'review' | 'signing' | 'success' | 'rejected' | 'failed';
const SIZES = [25, 50, 100] as const;

// Review → sign in wallet → result. Danger tokens lock the copy button.
export function CopyTradeSheet() {
  const { alert: target, close } = useCopyTarget();
  // Keep the last alert on screen while the sheet slides away.
  const [alert, setAlert] = useState(target);
  const [step, setStep] = useState<Step>('review');
  const [size, setSize] = useState<(typeof SIZES)[number]>(50);

  useEffect(() => {
    if (target) {
      setAlert(target);
      setStep('review');
    }
  }, [target]);

  async function sign() {
    setStep('signing');
    await new Promise((r) => setTimeout(r, 1200));
    setStep('success');
  }

  const locked = alert?.safety.level === 'danger';
  // Placeholder quote: Jupiter quote vs Coingecko price lands with the server.
  const priceGapPct = 0.6;

  return (
    <Sheet open={!!target} onClose={close} label="Copy trade">
      <View style={styles.body}>
        {alert && step === 'review' && (
          <Animated.View entering={motion.fadeIn} style={{ gap: space[4] }}>
            <View style={styles.row}>
              <TokenBadge symbol={alert.trade.token.symbol} size={44} />
              <View style={{ flex: 1 }}>
                <Text variant="caption" tone="secondary">
                  Copy {alert.walletLabel ?? shortAddress(alert.trade.wallet)}
                </Text>
                <Text variant="title">
                  {alert.trade.side === 'buy' ? 'Buy' : 'Sell'} {alert.trade.token.symbol}
                </Text>
              </View>
              <SafetyBadge level={alert.safety.level} />
            </View>

            {alert.safety.reasons.length > 0 && (
              <View style={[styles.reasons, locked && styles.reasonsDanger]}>
                {alert.safety.reasons.map((r) => (
                  <Text key={r} variant="caption" tone="secondary">
                    · {r}
                  </Text>
                ))}
              </View>
            )}

            <Divider />
            <Line label="Their trade" value={formatUsd(alert.trade.valueUsd)} />
            <Line label="Price" value={formatUsd(alert.trade.priceUsd)} />
            <Line label="Quote vs Coingecko" value={`${priceGapPct.toFixed(1)}% gap`} />
            <View style={styles.line}>
              <Text tone="secondary">Wallet 30d PnL</Text>
              <PnlText variant="numberSm" value={alert.walletPnl30dUsd} compact />
            </View>

            <Text variant="label" tone="muted">
              YOUR SIZE
            </Text>
            <View style={styles.sizes} accessibilityRole="radiogroup">
              {SIZES.map((s) => (
                <Button
                  key={s}
                  label={`$${s}`}
                  variant={s === size ? 'primary' : 'secondary'}
                  onPress={() => setSize(s)}
                  accessibilityState={{ selected: s === size }}
                  style={{ flex: 1 }}
                />
              ))}
            </View>

            {locked ? (
              <Button label="Locked: risky token" variant="danger" disabled full icon={<ShieldAlert size={18} color={color.pnl.down} />} />
            ) : (
              <Button label={`Copy for $${size}`} full onPress={sign} />
            )}
          </Animated.View>
        )}

        {step === 'signing' && (
          <Result icon={null} title="Confirm in your wallet" body="Approve the swap in your wallet app.">
            <Button label="Waiting for signature" loading full />
            <Button label="Cancel" variant="ghost" onPress={() => setStep('rejected')} />
          </Result>
        )}
        {step === 'success' && (
          <Result icon={<Check size={26} color={color.pnl.up} />} title="Trade sent" body="We’ll ping you when this wallet exits.">
            <Button label="Done" full onPress={close} />
          </Result>
        )}
        {step === 'rejected' && (
          <Result icon={<X size={26} color={color.text.secondary} />} title="Cancelled" body="Nothing was signed. Your funds didn’t move.">
            <Button label="Try again" full onPress={() => setStep('review')} />
          </Result>
        )}
        {step === 'failed' && (
          <Result icon={<X size={26} color={color.pnl.down} />} title="Trade failed" body="The swap didn’t go through. Your funds didn’t move.">
            <Button label="Try again" full onPress={() => setStep('review')} />
          </Result>
        )}
      </View>
    </Sheet>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text tone="secondary">{label}</Text>
      <Text variant="numberSm">{value}</Text>
    </View>
  );
}

function Result({ icon, title, body, children }: { icon: React.ReactNode; title: string; body: string; children: React.ReactNode }) {
  return (
    <Animated.View entering={motion.fadeIn} style={styles.result} accessibilityLiveRegion="polite">
      {icon ? <View style={styles.resultIcon}>{icon}</View> : null}
      <Text variant="title" align="center">
        {title}
      </Text>
      <Text tone="secondary" align="center">
        {body}
      </Text>
      <View style={{ alignSelf: 'stretch', gap: space[2], marginTop: space[3] }}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  reasons: { backgroundColor: color.bg.raised, borderRadius: radius.md, padding: space[3], gap: space[1] },
  reasonsDanger: { borderWidth: 1, borderColor: color.pnl.down },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sizes: { flexDirection: 'row', gap: space[2] },
  result: { alignItems: 'center', gap: space[2], paddingTop: space[4] },
  resultIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.bg.raised, alignItems: 'center', justifyContent: 'center', marginBottom: space[2] },
});
