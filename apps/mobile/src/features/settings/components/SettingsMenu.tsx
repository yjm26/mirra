import { Linking, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Bell, ChevronRight, CircleHelp, Code, Contrast, Scale, Wallet, Zap } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { formatPct, shortAddress } from '@/shared/lib/format';
import { appearance, color, fontFamily, radius, space } from '@/shared/theme';
import { Header, Screen, Tappable, Text } from '@/shared/ui';

type Row = { label: string; icon: typeof Wallet; value?: string; to?: Href; url?: string };
type Group = { title: string; rows: Row[] };

// Grouped Mirra Settings: hairline cards, subtle icon badges, consistent with Home & Tracker.
export function SettingsMenu() {
  const { walletAddress, minAlertUsd, quickBuyUsd, slippage } = useSession();

  const groups: Group[] = [
    {
      title: 'WALLET & TRADING',
      rows: [
        { label: 'Wallet', icon: Wallet, value: walletAddress ? shortAddress(walletAddress) : 'Not connected', to: '/settings/account' },
        { label: 'Trading', icon: Zap, value: `$${quickBuyUsd} · ${formatPct(slippage, slippage < 0.01 ? 1 : 0)}`, to: '/settings/trading' },
        { label: 'Notifications', icon: Bell, value: `Over $${minAlertUsd.toLocaleString('en-US')}`, to: '/settings/notifications' },
      ],
    },
    {
      title: 'PREFERENCES',
      rows: [
        { label: 'Appearance', icon: Contrast, value: { system: 'System', light: 'Light', dark: 'Dark' }[appearance], to: '/settings/appearance' },
      ],
    },
    {
      title: 'ABOUT',
      rows: [
        { label: 'Legal and Privacy', icon: Scale, to: '/settings/legal' },
        { label: 'Help and Support', icon: CircleHelp, url: 'https://github.com/yjm26/mirra/issues' },
        ...(__DEV__ ? [{ label: 'Developer', icon: Code, to: '/settings/developer' as Href }] : []),
      ],
    },
  ];

  return (
    <Screen>
      <Header title="Settings" back />
      {groups.map((g) => (
        <View key={g.title} style={styles.section}>
          <Text variant="label" tone="muted" style={styles.sectionLabel}>
            {g.title}
          </Text>
          <View style={styles.group}>
            {g.rows.map((r, i) => (
              <Tappable
                key={r.label}
                style={[styles.row, i === g.rows.length - 1 && styles.last]}
                hoverColor={color.bg.raised}
                accessibilityRole="link"
                onPress={() => (r.to ? router.push(r.to) : r.url ? void Linking.openURL(r.url) : null)}
              >
                <View style={styles.iconWrap}>
                  <r.icon size={16} color={color.text.primary} strokeWidth={1.85} />
                </View>
                <Text style={styles.label}>{r.label}</Text>
                {r.value ? (
                  <Text variant="caption" tone="muted" style={styles.val}>
                    {r.value}
                  </Text>
                ) : null}
                <ChevronRight size={16} color={color.text.muted} strokeWidth={1.85} />
              </Tappable>
            ))}
          </View>
        </View>
      ))}
      <Text variant="caption" tone="muted" align="center" style={styles.foot}>
        Mirra 0.1.0 · Market data by CoinGecko
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: space[2] },
  sectionLabel: { paddingHorizontal: space[1] },
  group: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.hairline,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[3] + 1,
    paddingHorizontal: space[4],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: color.border.hairline,
  },
  last: { borderBottomWidth: 0 },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: color.bg.raised,
    borderWidth: 1,
    borderColor: color.border.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1, fontFamily: fontFamily.medium, fontSize: 15, color: color.text.primary },
  val: { fontSize: 13, fontVariant: ['tabular-nums'] },
  foot: { marginTop: space[2] },
});
