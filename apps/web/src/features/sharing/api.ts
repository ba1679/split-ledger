import { ApiError, apiRequest } from '../../api/index.js';

export interface Invitation {
  id: string;
  tripId: string;
  invitedEmail: string;
  state: 'pending' | 'accepted' | 'revoked';
}

export interface InvitationPreview {
  tripId: string;
  tripName: string;
  state: 'pending' | 'accepted';
}

export interface TripShare {
  id: string;
  accountName: string;
  invitedEmail: string;
  linkedMemberId: string | null;
}

export interface Claim {
  id: string;
  shareId: string;
  memberId: string | null;
  nickname?: string;
  state: 'pending' | 'approved' | 'rejected' | 'cancelled';
}

export interface Receipt {
  operationId: string;
  kind: string;
  resourceId: string | null;
}

export const invitationPath = '/invite';

export function makeInvitationLink(token: string) {
  return `${window.location.origin}${invitationPath}#${new URLSearchParams({ token })}`;
}

export function newInvitationToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (part) =>
    part.toString(16).padStart(2, '0'),
  ).join('');
}

export function postSharing<T>(path: string, payload: object) {
  return apiRequest<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteSharing(path: string, operationId: string) {
  return apiRequest<void>(path, { method: 'DELETE', headers: { 'X-Operation-Id': operationId } });
}

export async function readSharingReceipt(
  operationId: string,
  kind: string,
  resourceId?: string | null,
) {
  try {
    const receipt = await apiRequest<Receipt>(`/api/sharing-operations/${operationId}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (
      receipt.operationId === operationId &&
      receipt.kind === kind &&
      (resourceId === undefined || receipt.resourceId === resourceId)
    )
      return receipt;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) throw error;
  }

  return null;
}

export function isSharingRejection(error: unknown) {
  return (
    error instanceof ApiError && error.status >= 400 && error.status < 500 && error.status !== 408
  );
}
