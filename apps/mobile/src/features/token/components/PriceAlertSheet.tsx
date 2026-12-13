import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Trash2 } from 'lucide-react-native';
import type { TokenRef } from '@mirra/core';
import { useSession } from '@/features/session';
import { formatUsd } from '@/shared/lib/format';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Button, Sheet, Text } from '@/shared/ui';

const DELTAS = [
  { label: '−20%', mult: 0.8 },
  { label: '−10%', mult: 0.9 },
  { label: '+20%', mult: 1.2 },
  { label: '+50%', mult: 1.5 },
  { label: '2x', mult: 2 },
] as const;

const cleanNum = (s: string) => s.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');

// Token price target alert sheet: 1-tap percentage targets + custom price + active alerts list.
export function PriceAlertSheet({
  open,
  onClose,
  token,
  priceUsd,
}: {
  open: boolean;
  onClose: () => void;
  token: TokenRef;
  priceUsd: number | null;
}) {
  const allAlerts = useSession((s) => s.priceAlerts);
  const alerts = useMemo(
    () => (allAlerts ?? []).filter((a) => a.mint === token.address && !a.triggered),
    [allAlerts, token.address],
  );
  const addAlert = useSession((s) => s.addPriceAlert);
  const removeAlert = useSession((s) => s.removePriceAlert);
  const [input, setInput] = useState('');

  const parsed = Number(input);
  const customValid = Number.isFinite(parsed) && parsed > 0 && priceUsd !== null && parsed !== priceUsd;

  const create = (target: number) => {
    if (priceUsd === null || !(target > 0)) return;
    Haptics.selectionAsync().catch(() => {});
    addAlert({
      mint: token.address,
      symbol: token.symbol,
      imageUrl: token.imageUrl,
      direction: target >= priceUsd ? 'above' : 'below',
      targetPriceUsd: target,
      createdPriceUsd: priceUsd,
    });
    setInput('');
  };

  return (
    <Sheet open={open} onClose={onClose} label={`Alerts for ${token.symbol}`}>
      <View style={{ gap: space[4] }}>
        <View style={{ gap: 3 }}>
          <Text style={styles.title}>Price alert · {token.symbol}</Text>
          <Text variant="caption" tone="muted">
            {priceUsd !== null ? `Current price ${formatUsd(priceUsd)}` : 'Price unavailable right now'}
          </Text>
        </View>

        {priceUsd !== null ? (
          <>
            <View style={styles.pills}>
              {DELTAS.map((d) => (
                <Pressable
                  key={d.label}
                  onPress={() => create(priceUsd * d.mult)}
                  style={({ pressed }) => [styles.pill, pressed && { opacity: 0.7 }]}
                >
                  <Text style={[styles.pillText, { color: d.mult >= 1 ? color.pnl.up : color.pnl.down }]}>
                    {d.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.customRow}>
              <Text style={styles.prefix}>$</Text>
              <TextInput
                value={input}
                onChangeText={(t) => setInput(cleanNum(t))}
                keyboardType="decimal-pad"
                placeholder="Custom target price"
                placeholderTextColor={color.text.muted}
                style={styles.input}
                accessibilityLabel="Custom target price in USD"
              />
              <Pressable
                disabled={!customValid}
                onPress={() => create(parsed)}
                style={[styles.addBtn, !customValid && styles.addBtnOff]}
              >
                <Text style={[styles.addBtnText, !customValid && styles.addBtnTextOff]}>Add</Text>
              </Pressable>
            </View>
          </>
        ) : null}

        {alerts.length > 0 ? (
          <View style={{ gap: space[2] }}>
            <Text variant="label" tone="muted">
              ACTIVE ALERTS
            </Text>
            <View style={styles.list}>
              {alerts.map((a, i) => (
                <View key={a.id} style={[styles.row, i > 0 && styles.rowDivide]}>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={styles.rowTitle}>
                      {a.direction === 'above' ? 'Rises above' : 'Drops below'} {formatUsd(a.targetPriceUsd)}
                    </Text>
                    <Text variant="caption" tone="muted">
                      Set at {formatUsd(a.createdPriceUsd)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      removeAlert(a.id);
                    }}
                    hitSlop={8}
                    style={styles.delBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Remove alert"
                  >
                    <Trash2 size={15} color={color.text.muted} strokeWidth={1.85} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <Button label="Done" variant="secondary" full onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: color.text.primary },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: color.bg.base,
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  pillText: { fontFamily: fontFamily.display, fontSize: 13, fontVariant: ['tabular-nums'] },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: color.bg.base,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border.hairline,
    paddingHorizontal: space[3],
    height: 44,
  },
  prefix: { fontFamily: fontFamily.medium, fontSize: 15, color: color.text.muted },
  input: { flex: 1, color: color.text.primary, fontFamily: fontFamily.medium, fontSize: 15, fontVariant: ['tabular-nums'] },
  addBtn: {
    height: 30,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: color.accent.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnOff: { backgroundColor: color.bg.raised },
  addBtnText: { fontFamily: fontFamily.display, fontSize: 12, color: color.accent.on },
  addBtnTextOff: { color: color.text.muted },
  list: {
    backgroundColor: color.bg.base,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3] },
  rowDivide: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: color.border.hairline },
  rowTitle: { fontFamily: fontFamily.medium, fontSize: 14, color: color.text.primary, fontVariant: ['tabular-nums'] },
  delBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
