import { useState } from 'react';
import { RefreshControl } from 'react-native';
import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { color } from '../theme';

// Pull to refresh for a screen: refetches its queries (by key prefix) and spins only while that runs,
// not during background polling.
export function usePullRefresh(keys: QueryKey[]) {
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all(keys.map((queryKey) => qc.refetchQueries({ queryKey, type: 'active' })));
    } finally {
      setRefreshing(false);
    }
  };
  return <RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={color.text.secondary} />;
}
