import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { router } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { FileText, Wallet } from 'lucide-react-native';
import { totalPnl } from '@mirra/core';
import { useSession } from '@/features/session';
import { Button, Card, Divider, EmptyState, Header, PnlText, QueryView, Screen, Skeleton, Text, TokenBadge } from '@/shared/ui';
import { formatUsd } from '@/shared/lib/format';
import { color, motion, space } from '@/shared/theme';
import { usePnlReport } from '../api';
import { exportPdf, toCsv } from '../export';

const YEAR = 2026;

export function ReportScreen() {
  const wallet = useSession((s) => s.walletAddress);
  const report = usePnlReport(wallet, YEAR);
  const [busy, setBusy] = useState<'pdf' | 'csv' | null>(null);
  const [done, setDone] = useState<string | null>(null);

  if (!wallet) {
    return (
      <Screen>
        <Header title="Your PnL" />
        <EmptyState
          icon={<Wallet color={color.text.secondary} size={28} strokeWidth={1.5} />}
          title="Connect a wallet"
          body="Every trade priced at the time it happened."
          action={{ label: 'Connect wallet', onPress: () => router.push('/connect') }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Header title="Your PnL" />
      <Text tone="secondary">Every trade in {YEAR}, priced by CoinGecko at the moment you made it.</Text>
      <QueryView
        query={report}
        isEmpty={(d) => d.length === 0}
        loading={
          <Card>
            <Skeleton width="35%" />
            <Skeleton width="60%" height={32} />
            <Skeleton width="80%" />
          </Card>
        }
        empty={<EmptyState icon={<FileText color={color.text.secondary} size={28} strokeWidth={1.5} />} title="No trades this year" body="No swaps yet." />}
      >
        {(rows) => {
          const t = totalPnl(rows);
          return (
            <Animated.View entering={motion.fadeIn} style={{ gap: space[4] }}>
              <Card>
                <Text variant="label" tone="muted">
                  REALIZED {YEAR}
                </Text>
                <PnlText variant="number" value={t.realizedUsd} />
                <Divider />
                <View style={styles.line}>
                  <Text tone="secondary">Unrealized</Text>
                  <PnlText variant="numberSm" value={t.unrealizedUsd} />
                </View>
              </Card>
              <View style={styles.actions}>
                <Button
                  label="Export PDF"
                  loading={busy === 'pdf'}
                  style={{ flex: 1 }}
                  onPress={async () => {
                    setBusy('pdf');
                    try {
                      await exportPdf(rows, wallet, YEAR);
                      setDone('PDF ready');
                    } finally {
                      setBusy(null);
                    }
                  }}
                />
                <Button
                  label="Copy CSV"
                  variant="secondary"
                  style={{ flex: 1 }}
                  onPress={async () => {
                    await Clipboard.setStringAsync(toCsv(rows));
                    setDone('CSV copied');
                  }}
                />
              </View>
              {done ? (
                <Animated.View entering={motion.fadeIn}>
                  <Text variant="caption" tone="secondary" align="center" accessibilityLiveRegion="polite">
                    {done}
                  </Text>
                </Animated.View>
              ) : null}
              <Text variant="label" tone="muted">
                BY TOKEN
              </Text>
              {rows.map((r, i) => (
                <Animated.View key={r.token.address} entering={motion.enterUp(i)}>
                  <Card style={styles.row}>
                    <TokenBadge symbol={r.token.symbol} imageUrl={r.token.imageUrl} size={32} />
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyStrong">{r.token.symbol}</Text>
                      <Text variant="caption" tone="muted">
                        {r.trades} {r.trades === 1 ? 'trade' : 'trades'} · bought {formatUsd(r.boughtUsd, true)}
                      </Text>
                    </View>
                    <PnlText variant="numberSm" value={r.realizedUsd} />
                  </Card>
                </Animated.View>
              ))}
              <Text variant="caption" tone="muted" align="center">
                Not tax advice. Prices: CoinGecko.
              </Text>
            </Animated.View>
          );
        }}
      </QueryView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  actions: { flexDirection: 'row', gap: space[2] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3] },
});
