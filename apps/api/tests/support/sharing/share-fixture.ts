import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { requireProductTable, seedIdentity, seedTrip, type SeedTrip } from '../seed.js';
import type { Identity, LedgerWorld } from '../world.js';

export async function seedShare(
  world: LedgerWorld,
  trip: SeedTrip,
  account: Identity,
  state: 'active' | 'ended' = 'active',
) {
  const invitation = { id: randomUUID(), token: randomBytes(32).toString('base64url') };
  const shareId = randomUUID();
  await requireProductTable(world, 'trip_invitations');
  await requireProductTable(world, 'trip_shares');
  await world.db.query(
    `WITH accepted AS (
       INSERT INTO trip_invitations
         (id, owner_id, trip_id, invited_email, invited_email_key, token_digest, created_at, accepted_at)
       VALUES ($1,$2,$3,$4,$4,$5,now(),now()) RETURNING id,owner_id,trip_id
     )
     INSERT INTO trip_shares (id, owner_id, trip_id, invitation_id, account_id, joined_at, ended_at)
     SELECT $6,owner_id,trip_id,id,$7,now(),CASE WHEN $8::boolean THEN now() END FROM accepted`,
    [
      invitation.id,
      trip.owner_id,
      trip.id,
      account.email,
      createHash('sha256').update(invitation.token).digest(),
      shareId,
      account.id,
      state === 'ended',
    ],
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
    [
      invitation.id,
      trip.owner_id,
      trip.id,
      account.email,
      createHash('sha256').update(invitation.token).digest(),
    ],
  );

  return invitation;
}

export async function seedApprovedClaim(
  world: LedgerWorld,
  trip: SeedTrip,
  shareId: string,
  memberId: string,
) {
  const id = randomUUID();
  await requireProductTable(world, 'trip_member_claims');
  const { rows } = await world.db.query(
    `WITH linked AS (
       UPDATE trip_shares SET linked_member_id=$4
       WHERE id=$3 AND owner_id=$1 AND trip_id=$2 AND ended_at IS NULL
         AND linked_member_id IS NULL
       RETURNING id, owner_id, trip_id, linked_member_id
     )
     INSERT INTO trip_member_claims (id, owner_id, trip_id, share_id, member_id, state, requested_at, decided_at)
     SELECT $5, owner_id, trip_id, id, linked_member_id, 'approved', now(), now() FROM linked
     RETURNING id`,
    [trip.owner_id, trip.id, shareId, memberId, id],
  );
  expect(rows).toEqual([{ id }]);

  return id;
}

export async function seedUnlinkedClaim(
  world: LedgerWorld,
  trip: SeedTrip,
  shareId: string,
  memberId: string,
  state: 'pending' | 'rejected',
) {
  const id = randomUUID();
  await requireProductTable(world, 'trip_member_claims');
  const { rows } = await world.db.query(
    `INSERT INTO trip_member_claims (id, owner_id, trip_id, share_id, member_id, state, requested_at, decided_at)
     VALUES ($1,$2,$3,$4,$5,$6::trip_claim_state,now(),CASE WHEN $6::trip_claim_state='rejected' THEN now() END)
     RETURNING id, share_id, member_id, state, decided_at`,
    [id, trip.owner_id, trip.id, shareId, memberId, state],
  );
  expect(rows).toEqual([
    {
      id,
      share_id: shareId,
      member_id: memberId,
      state,
      decided_at: state === 'pending' ? null : expect.any(Date),
    },
  ]);

  return id;
}

export async function seedSharedMemberPhotos(world: LedgerWorld) {
  const owner = await seedIdentity(world, '房主');
  const collaborator = await seedIdentity(world, '協作者');
  const outsider = await seedIdentity(world, '外旅行房主');
  const trip = await seedTrip(world, '頭像測試旅行', owner.name);
  const otherTrip = await seedTrip(world, '外旅行', outsider.name);
  const photos = {
    owner: 'https://images.example.test/owner.png',
    collaborator: 'https://images.example.test/collaborator.png',
    outsider: 'https://images.example.test/outsider.png',
  };
  await world.db.query(
    `UPDATE auth."user" AS account SET image=photo.url
     FROM (VALUES ($1::text,$2::text),($3,$4),($5,$6)) AS photo(id,url)
     WHERE account.id=photo.id`,
    [owner.id, photos.owner, collaborator.id, photos.collaborator, outsider.id, photos.outsider],
  );

  const ownerMembers = await world.db.query<{ id: string; trip_id: string }>(
    "SELECT id, trip_id FROM trip_members WHERE trip_id IN ($1,$2) AND role='owner'",
    [trip.id, otherTrip.id],
  );
  const ownerMemberId = ownerMembers.rows.find(({ trip_id }) => trip_id === trip.id)!.id;
  const otherMemberId = ownerMembers.rows.find(({ trip_id }) => trip_id === otherTrip.id)!.id;
  const linkedMemberId = randomUUID();
  const unlinkedMemberId = randomUUID();
  await world.db.query(
    `INSERT INTO trip_members (id, owner_id, trip_id, role, name, is_active, google_email_hint)
     VALUES ($1,$2,$3,'companion',$4,true,$5),($6,$2,$3,'companion',$4,true,NULL)`,
    [linkedMemberId, owner.id, trip.id, '同名旅伴', collaborator.email, unlinkedMemberId],
  );
  const { shareId } = await seedShare(world, trip, collaborator);
  await seedApprovedClaim(world, trip, shareId, linkedMemberId);

  return {
    trip,
    otherTrip,
    shareId,
    owner,
    collaborator,
    outsider,
    photos,
    ownerMemberId,
    otherMemberId,
    linkedMemberId,
    unlinkedMemberId,
  };
}
