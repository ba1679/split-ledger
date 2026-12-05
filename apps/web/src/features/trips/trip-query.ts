import { queryOptions } from '@tanstack/react-query';
import { apiRequest, type Trip } from '../../api/index.js';

export function tripReadOptions(accountId: string, tripId: string | undefined) {
  return queryOptions({
    queryKey: ['account', accountId, 'trip', tripId] as const,
    queryFn: ({ signal }) => apiRequest<Trip>(`/api/trips/${tripId}`, { signal }),
  });
}
