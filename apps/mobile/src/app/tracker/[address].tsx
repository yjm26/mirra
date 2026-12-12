import { useLocalSearchParams } from 'expo-router';
import { TrackedWalletScreen } from '@/features/tracker';

export default function TrackedWallet() {
  const { address } = useLocalSearchParams<{ address: string }>();
  return <TrackedWalletScreen address={address} />;
}
