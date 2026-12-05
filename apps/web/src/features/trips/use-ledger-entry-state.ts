import { useEffect, useState, type RefObject } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiError } from '../../api/index.js';
import { useSession } from '../auth/session.js';
import { tripReadOptions } from './trip-query.js';
import type { TripState } from './management-api.js';

/** Verify every ledger entry before showing cached accounting, including same-route re-entry. */
export function useLedgerEntryState(
  tripId: string | undefined,
  unavailableHeading: RefObject<HTMLHeadingElement | null>,
) {
  const { account } = useSession();
  const client = useQueryClient();
  const [entryId] = useState(() => crypto.randomUUID());
  const authority = useQuery({
    queryKey: ['account', account!.id, 'trip', tripId, 'entry-state', entryId],
    queryFn: async ({ signal }): Promise<TripState> => {
      try {
        return await apiRequest<TripState>(`/api/trips/${tripId}/state`, { signal });
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 404) throw error;

        // The ordinary trip read verifies current collaborator access and already backs the ledger.
        const shared = await client.fetchQuery(tripReadOptions(account!.id, tripId));
        if (shared.access?.role !== 'collaborator') throw error;

        return {
          state: 'active',
          lifecycleRevision: shared.lifecycleRevision,
          thumbnailRevision: shared.thumbnailRevision,
          hasThumbnail: shared.hasThumbnail,
        };
      }
    },
    retry: false,
    gcTime: 0,
  });
  useEffect(() => {
    if (
      authority.data?.state &&
      authority.data.state !== 'active' &&
      (!document.activeElement ||
        document.activeElement === document.body ||
        !document.activeElement.isConnected)
    ) {
      unavailableHeading.current?.focus({ preventScroll: true });
    }
  }, [authority.data?.state, unavailableHeading]);

  return authority;
}

export function isTripAccessDenied(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.status === 401 ||
      error.status === 404 ||
      error.code === 'TRIP_TRASHED' ||
      error.code === 'TRIP_PURGED')
  );
}

/** Cancel in-flight reads before discarding data from an unavailable ledger. */
export function useUnavailableLedgerCleanup(
  tripId: string | undefined,
  state: TripState | undefined,
  denied: boolean,
) {
  const { account } = useSession();
  const client = useQueryClient();
  const [deniedTrip, setDeniedTrip] = useState<string>();
  const accessLost = denied || (tripId !== undefined && deniedTrip === tripId);
  const unavailable = accessLost || (state !== undefined && state.state !== 'active');

  useEffect(() => {
    // Keep the denial visible even after discarding the query that reported it.
    if (denied) setDeniedTrip(tripId);
  }, [denied, tripId]);

  useEffect(() => {
    if (!unavailable) return;
    const predicate = (query: { queryKey: readonly unknown[] }) =>
      query.queryKey[0] === 'account' &&
      query.queryKey[1] === account!.id &&
      query.queryKey[2] !== 'expense-draft' &&
      query.queryKey.includes(tripId) &&
      !query.queryKey.includes('entry-state');
    void client.cancelQueries({ predicate }).then(() => client.removeQueries({ predicate }));
    void client.invalidateQueries({ queryKey: ['account', account!.id, 'trips'] });
  }, [client, account, tripId, unavailable]);

  return accessLost;
}
