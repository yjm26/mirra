import { router } from 'expo-router';
import { Bell } from 'lucide-react-native';
import { EmptyState, Screen } from '@/shared/ui';
import { color } from '@/shared/theme';

// Push history lands here once the server sends alerts.
export function AlertsScreen() {
  return (
    <Screen>
      <EmptyState
        icon={<Bell color={color.text.secondary} size={28} strokeWidth={1.5} />}
        title="No alerts yet"
        body="When a wallet you follow buys or sells, it shows up here and on your lock screen."
        action={{ label: 'Find wallets', onPress: () => router.push('/leaderboard') }}
      />
    </Screen>
  );
}
