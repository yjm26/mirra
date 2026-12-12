import { Linking, StyleSheet, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Bell, ChevronRight, CircleHelp, Code, Contrast, Scale, User, Zap } from 'lucide-react-native';
import { useSession } from '@/features/session';
import { formatPct, shortAddress } from '@/shared/lib/format';
import { appearance, color, space , radius } from '@/shared/theme';
import { Header, Screen, Tappable, Text } from '@/shared/ui';

type Row = { label: string; icon: typeof User; value?: string; to?: Href; url?: string };

// Settings list, one row per page.
export function SettingsMenu() {
  const { walletAddress, minAlertUsd, quickBuyUsd, slippage } = useSession();
  const rows: Row[] = [
    { label: 'Profile and Account', icon: User, value: walletAddress ? shortAddress(walletAddress) : 'No wallet', to: '/settings/account' },
    { label: 'Appearance', icon: Contrast, value: { system: 'System', light: 'Light', dark: 'Dark' }[appearance], to: '/settings/appearance' },
    { label: 'Notifications', icon: Bell, value: `Over $${minAlertUsd.toLocaleString('en-US')}`, to: '/settings/notifications' },
    { label: 'Trading', icon: Zap, value: `$${quickBuyUsd} · ${formatPct(slippage, slippage < 0.01 ? 1 : 0)}`, to: '/settings/trading' },
    { label: 'Legal and Privacy', icon: Scale, to: '/settings/legal' },
    { label: 'Help and Support', icon: CircleHelp, url: 'https://github.com/yjm26/mirra/issues' },
    ...(__DEV__ ? [{ label: 'Developer', icon: Code, to: '/settings/developer' as Href }] : []),
  ];
  return (
    <Screen>
      <Header title="Settings" back />
      <View style={styles.group}>
        {rows.map((r, i) => (
          <Tappable key={r.label} style={[styles.row, i === rows.length - 1 && styles.last]} accessibilityRole="link" onPress={() => (r.to ? router.push(r.to) : r.url ? void Linking.openURL(r.url) : null)}>
            <r.icon size={20} color={color.text.primary} strokeWidth={1.75} />
            <Text variant="bodyStrong" style={{ flex: 1 }}>
              {r.label}
            </Text>
            {r.value ? (
              <Text variant="caption" tone="muted">
                {r.value}
              </Text>
            ) : null}
            <ChevronRight size={18} color={color.text.muted} strokeWidth={1.75} />
          </Tappable>
        ))}
      </View>
      <Text variant="caption" tone="muted" align="center">
        Mirra 0.1.0 · Market data by CoinGecko
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  group: { backgroundColor: color.bg.surface, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space[4], paddingVertical: space[4], paddingHorizontal: space[4], borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border.hairline },
  last: { borderBottomWidth: 0 },
});
