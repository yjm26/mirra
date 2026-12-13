import { router } from 'expo-router';
import { queryClient } from '@/shared/lib/queryClient';
import { walletFeedQuery, walletProfileQuery } from './api';

// Start a wallet's profile and trades before the screen opens.
export function prefetchWallet(address: string) {
  void queryClient.prefetchQuery(walletProfileQuery(address));
  void queryClient.prefetchQuery(walletFeedQuery(address));
}

export function openWallet(address: string) {
  prefetchWallet(address);
  router.push({ pathname: '/wallet/[address]', params: { address } });
}
