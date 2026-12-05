import { apiRequest, ApiError } from '../../api/index.js';
import type { TripState } from '../trips/management-api.js';
import { expenseMessage } from './messages.js';

export type WriteIntent =
  | {
      kind: 'save';
      operationId: string;
      operationKind: 'create_expense' | 'update_expense';
      id: string;
    }
  | { kind: 'delete'; operationId: string; operationKind: 'delete_expense' };

export function unconfirmedMessageKey(kind: WriteIntent['kind']) {
  return kind === 'save' ? 'unconfirmedSave' : 'unconfirmedDelete';
}

export class UnconfirmedWrite extends Error {
  constructor(
    readonly intent: WriteIntent,
    cause: unknown,
  ) {
    super(expenseMessage(unconfirmedMessageKey(intent.kind)), { cause });
  }
}

export class OfflineWrite extends Error {
  constructor(readonly kind: WriteIntent['kind']) {
    super(expenseMessage(kind === 'save' ? 'offlineSave' : 'offlineDelete'));
  }
}

export class UnavailableTrip extends Error {
  constructor(readonly state: TripState) {
    super(expenseMessage(state.state === 'trash' ? 'tripTrashed' : 'tripPurged'));
  }
}

export function definitelyRejected(error: unknown) {
  return error instanceof ApiError && error.status < 500;
}

export function currentTripState(tripId: string) {
  return apiRequest<TripState>(`/api/trips/${tripId}/state`, {
    signal: AbortSignal.timeout(5000),
  });
}
