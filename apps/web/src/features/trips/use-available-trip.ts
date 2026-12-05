import { useCallback, useSyncExternalStore } from 'react';
import { notifyManager, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../auth/session.js';
import { tripReadOptions } from './trip-query.js';
import type { TripState } from './management-api.js';

/** Cached metadata is available only while every current ledger entry agrees it is active. */
export function useAvailableTrip(tripId: string | undefined) {
  const { account } = useSession();
  const client = useQueryClient();
  const entryStateKey = ['account', account!.id, 'trip', tripId, 'entry-state'];
  const subscribe = useCallback(
    (notify: () => void) => client.getQueryCache().subscribe(notifyManager.batchCalls(notify)),
    [client],
  );
  const entryUnavailable = useSyncExternalStore(subscribe, () =>
    client
      .getQueriesData<TripState>({ queryKey: entryStateKey })
      .some(([, state]) => state?.state !== 'active'),
  );
  const trip = useQuery({
    ...tripReadOptions(account!.id, tripId),
    enabled: Boolean(tripId),
    retry: false,
  });

  const verifyingShare = trip.data?.access?.role === 'collaborator' && !trip.isFetchedAfterMount;

  return trip.error || entryUnavailable || verifyingShare ? undefined : trip.data;
}
