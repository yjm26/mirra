import { useQuery } from '@tanstack/react-query';
import type { PnlRow } from '@mirra/core';
import { mockFetch, mockPnl } from '@/shared/lib/mock';

export function usePnlReport(wallet: string | null, year: number) {
  return useQuery({
    queryKey: ['pnl', wallet, year],
    enabled: !!wallet,
    queryFn: () => mockFetch<PnlRow[]>(mockPnl, { emptyValue: [] }),
  });
}
