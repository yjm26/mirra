import type { UseQueryResult } from '@tanstack/react-query';
import { ListSkeleton } from './Skeleton';
import { ErrorState } from './StateView';

type Props<T> = {
  query: UseQueryResult<T>;
  isEmpty?: (data: T) => boolean;
  loading?: React.ReactNode;
  empty?: React.ReactNode;
  children: (data: T) => React.ReactNode;
};

// Renders loading, error, empty or data for any query, so no screen forgets a state.
export function QueryView<T>({ query, isEmpty, loading, empty, children }: Props<T>) {
  if (query.isPending) return <>{loading ?? <ListSkeleton />}</>;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  if (isEmpty?.(query.data) && empty) return <>{empty}</>;
  return <>{children(query.data)}</>;
}
