import type { TripAccess } from '../../api/index.js';

export function arrangementPaymentPath(tripId: string, arrangementKey: string) {
  return `/trips/${tripId}/settlements/new?arrangementKey=${encodeURIComponent(arrangementKey)}`;
}

export function canRecordArrangementPayment(
  access: TripAccess | undefined,
  debtorMemberId: string,
) {
  return access?.role !== 'collaborator' || access.linkedMemberId === debtorMemberId;
}
