import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { requireProductTable, type SeedTrip } from '../seed.js';
import type { Identity, LedgerWorld } from '../world.js';

export async function seedShare(
  world: LedgerWorld,
  trip: SeedTrip,
  account: Identity,
  state: 'active' | 'ended' = 'active',
) {
  const invitation = { id: randomUUID(), token: randomBytes(32).toString('base64url') };
  const shareId = randomUUID();
  const endedAt = state === 'ended' ? new Date() : null;
  await requireProductTable(world, 'trip_invitations');
  await requireProductTable(world, 'trip_shares');
  await world.db.query(
    `WITH accepted AS (
       INSERT INTO trip_invitations
         (id, owner_id, trip_id, invited_email, invited_email_key, token_digest, created_at, accepted_at)
       VALUES ($1,$2,$3,$4,$4,$5,now(),now()) RETURNING id,owner_id,trip_id
     )
     INSERT INTO trip_shares (id, owner_id, trip_id, invitation_id, account_id, joined_at, ended_at)
     SELECT $6,owner_id,trip_id,id,$7,now(),$8 FROM accepted`,
    [invitation.id, trip.owner_id, trip.id, account.email, createHash('sha256').update(invitation.token).digest(), shareId, account.id, endedAt],
  );

  return { invitation, shareId };
}

export async function seedPendingInvitation(world: LedgerWorld, trip: SeedTrip, account: Identity) {
  const invitation = { id: randomUUID(), token: randomBytes(32).toString('base64url') };
  await requireProductTable(world, 'trip_invitations');

  await world.db.query(
    `INSERT INTO trip_invitations
     (id, owner_id, trip_id, invited_email, invited_email_key, token_digest, created_at)
     VALUES ($1,$2,$3,$4,$4,$5,now())`,
    [invitation.id, trip.owner_id, trip.id, account.email, createHash('sha256').update(invitation.token).digest()],
  );

  return invitation;
}
