import { useLocalSearchParams } from 'expo-router';
import { TokenScreen } from '@/features/token';

export default function TokenRoute() {
  const { address } = useLocalSearchParams<{ address: string }>();
  return <TokenScreen address={address} />;
}
