import { useLocalSearchParams } from 'expo-router';
import { WalletProfileScreen } from '@/features/wallet-profile';

export default function WalletRoute() {
  const { address } = useLocalSearchParams<{ address: string }>();
  return <WalletProfileScreen address={address} />;
}
