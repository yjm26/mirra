import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { ChevronDown, ChevronUp, Radar } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { useTracker } from '@/features/tracker/store';
import { openWallet } from '@/features/wallet-profile/open';
import { formatPct, formatUsd, shortAddress, timeAgo } from '@/shared/lib/format';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Avatar, Text } from '@/shared/ui';
import { useTokenConfluence } from '../api';

// Shows when any of the user's tracked wallets hold or recently traded this token.
// Renders nothing if none of the user's tracked wallets touched the token (zero noise).
export function ConfluenceStrip({
  address,
  symbol,
  onOpenWallet,
}: {
  address: string;
  symbol?: string;
  onOpenWallet?: () => void;
}) {
  const followed = useSession((s) => s.followed);
  const labels = useTracker((s) => s.labels);
  const [open, setOpen] = useState(false);
  const q = useTokenConfluence(address, followed);
  const data = q.data;

  if (!data || data.holders.length === 0) return null;

  const { holders, holdingCount, exitedCount, avgEntryUsd, currentPriceUsd } = data;
  const movePct = avgEntryUsd && currentPriceUsd ? currentPriceUsd / avgEntryUsd - 1 : null;
  const headline =
    holdingCount > 0
      ? `${holdingCount} tracked ${holdingCount === 1 ? 'wallet holds' : 'wallets hold'}${symbol ? ` ${symbol}` : ''}`
      : `${exitedCount} tracked ${exitedCount === 1 ? 'wallet' : 'wallets'} traded${symbol ? ` ${symbol}` : ''}`;

  return (
    <View style={styles.card}>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setOpen((v) => !v);
        }}
        style={styles.head}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <View style={styles.iconWrap}>
          <Radar size={15} color={holdingCount > 0 ? color.pnl.up : color.text.secondary} strokeWidth={2} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title} numberOfLines={1}>
            {headline}
          </Text>
          <Text variant="caption" tone="muted" numberOfLines={1}>
            {avgEntryUsd !== null
              ? `Avg entry ${formatUsd(avgEntryUsd)}`
              : data.totalBuyUsd > 0
                ? `Total bought ${formatUsd(data.totalBuyUsd)}`
                : 'Active in last 30d · tap to inspect'}
            {movePct !== null ? ` · ${formatPct(movePct)} vs entry` : ''}
          </Text>
        </View>
        {movePct !== null ? (
          <Text style={[styles.badge, { color: movePct >= 0 ? color.pnl.up : color.pnl.down }]}>
            {formatPct(movePct)}
          </Text>
        ) : null}
        {open ? <ChevronUp size={16} color={color.text.muted} /> : <ChevronDown size={16} color={color.text.muted} />}
      </Pressable>

      {open ? (
        <View style={styles.list}>
          {holders.map((h) => {
            const name = labels[h.wallet] ?? shortAddress(h.wallet);
            const up = (h.roi ?? 0) >= 0;
            return (
              <Pressable
                key={h.wallet}
                onPress={() => {
                  onOpenWallet?.();
                  openWallet(h.wallet);
                }}
                style={({ pressed }) => [styles.row, pressed && { opacity: 0.72 }]}
              >
                <Avatar seed={h.wallet} size={30} />
                <View style={{ flex: 1, gap: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.walletName} numberOfLines={1}>
                      {name}
                    </Text>
                    <View style={[styles.pill, h.status === 'holding' ? styles.pillHold : styles.pillExit]}>
                      <Text style={[styles.pillText, h.status === 'holding' ? styles.pillTextHold : styles.pillTextExit]}>
                        {h.status === 'holding' ? 'Holding' : 'Exited'}
                      </Text>
                    </View>
                  </View>
                  <Text variant="caption" tone="muted">
                    {[h.totalBuyUsd > 0 ? `${formatUsd(h.totalBuyUsd)} in` : null, h.avgEntryUsd ? `avg ${formatUsd(h.avgEntryUsd)}` : null, h.lastAt ? timeAgo(h.lastAt) : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                {h.roi !== null ? (
                  <Text style={[styles.roi, { color: up ? color.pnl.up : color.pnl.down }]}>{formatPct(h.roi)}</Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.md,
    backgroundColor: color.bg.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingHorizontal: space[4],
    paddingVertical: space[3],
  },
  iconWrap: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    backgroundColor: color.bg.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: fontFamily.display,
    fontSize: 13.5,
    color: color.text.primary,
  },
  badge: {
    fontFamily: fontFamily.display,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.border.hairline,
    paddingHorizontal: space[4],
    paddingVertical: space[2],
    gap: space[2],
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: 6,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  walletName: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: color.text.primary,
    flexShrink: 1,
  },
  pill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: radius.pill,
  },
  pillHold: {
    backgroundColor: color.bg.raised,
  },
  pillExit: {
    backgroundColor: color.bg.raised,
  },
  pillText: {
    fontFamily: fontFamily.display,
    fontSize: 10,
  },
  pillTextHold: {
    color: color.pnl.up,
  },
  pillTextExit: {
    color: color.text.muted,
  },
  roi: {
    fontFamily: fontFamily.display,
    fontSize: 12.5,
    fontVariant: ['tabular-nums'],
  },
});
