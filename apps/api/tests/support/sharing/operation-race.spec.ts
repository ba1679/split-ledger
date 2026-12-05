import { randomUUID } from 'node:crypto';
import type { APIResponse } from '@playwright/test';
import { test, expect } from '../fixtures.js';
import { seedIdentity, seedTrip } from '../seed.js';
import { holdTripRow } from '../trip-management/row-lock.js';
import type { Identity, LedgerWorld } from '../world.js';
import { seedPendingInvitation, seedShare, seedUnlinkedClaim } from './share-fixture.js';

function headers(world: LedgerWorld, identity: Identity, operationId?: string) {
  return {
    origin: world.get<string>('webOrigin'),
    cookie: identity.cookie,
    ...(operationId ? { 'X-Operation-Id': operationId } : {}),
  };
}

async function contend(
  world: LedgerWorld,
  tripId: string,
  first: () => Promise<APIResponse>,
  second: () => Promise<APIResponse>,
) {
  const barrier = await holdTripRow(world, tripId);
  const requests = [first()];
  try {
    await barrier.waitForBlockedWriter();
    requests.push(second());
    await barrier.waitForBlockedWriter(2);
    await barrier.release();

    return await Promise.all(requests);
  } finally {
    await barrier.release();
    await Promise.allSettled(requests);
  }
}

async function receipts(world: LedgerWorld, tripId: string) {
  return (
    await world.db.query(
      'SELECT operation_id, kind, result_id FROM shared_operation_receipts WHERE trip_id=$1',
      [tripId],
    )
  ).rows;
}

for (const first of ['accept', 'revoke'] as const) {
  test(`invitation ${first} wins while the other command waits on the trip`, async ({ world }) => {
    const owner = await seedIdentity(world);
    const invitee = await seedIdentity(world, 'Invitee');
    const trip = await seedTrip(world, 'Invitation race');
    const invitation = await seedPendingInvitation(world, trip, invitee);
    const acceptId = randomUUID();
    const revokeId = randomUUID();
    const accept = () =>
      world.api.post('/api/invitations/accept', {
        headers: headers(world, invitee),
        data: { token: invitation.token, operationId: acceptId },
      });
    const revoke = () =>
      world.api.delete(`/api/trips/${trip.id}/invitations/${invitation.id}`, {
        headers: headers(world, owner, revokeId),
      });

    const accepted = first === 'accept';
    const [winner, loser] = await contend(
      world,
      trip.id,
      ...((accepted ? [accept, revoke] : [revoke, accept]) as [typeof accept, typeof revoke]),
    );
    expect(winner!.status()).toBe(accepted ? 201 : 204);
    expect(loser!.status()).toBe(409);
    expect(await loser!.json()).toMatchObject({ code: 'INVITATION_UNAVAILABLE' });

    expect(
      (
        await world.db.query('SELECT accepted_at, revoked_at FROM trip_invitations WHERE id=$1', [
          invitation.id,
        ])
      ).rows,
    ).toEqual([
      {
        accepted_at: accepted ? expect.any(Date) : null,
        revoked_at: accepted ? null : expect.any(Date),
      },
    ]);
    const shares = (
      await world.db.query(
        'SELECT id, account_id, ended_at FROM trip_shares WHERE invitation_id=$1',
        [invitation.id],
      )
    ).rows;
    expect(shares).toEqual(
      accepted ? [{ id: expect.any(String), account_id: invitee.id, ended_at: null }] : [],
    );
    expect(await receipts(world, trip.id)).toEqual([
      {
        operation_id: accepted ? acceptId : revokeId,
        kind: accepted ? 'accept_invitation' : 'revoke_invitation',
        result_id: accepted ? shares[0].id : invitation.id,
      },
    ]);
  });
}

test('concurrent approvals can link only one account to a companion', async ({ world }) => {
  const owner = await seedIdentity(world);
  const trip = await seedTrip(world, 'Approval race');
  const memberId = randomUUID();
  await world.db.query(
    "INSERT INTO trip_members(id,owner_id,trip_id,role,name,is_active) VALUES($1,$2,$3,'companion','Mei',true)",
    [memberId, owner.id, trip.id],
  );
  const firstShare = await seedShare(world, trip, await seedIdentity(world, 'First'));
  const secondShare = await seedShare(world, trip, await seedIdentity(world, 'Second'));
  const firstClaim = await seedUnlinkedClaim(world, trip, firstShare.shareId, memberId, 'pending');
  const secondClaim = await seedUnlinkedClaim(
    world,
    trip,
    secondShare.shareId,
    memberId,
    'pending',
  );
  const firstId = randomUUID();
  const approve = (claim: string, operationId: string) =>
    world.api.post(`/api/trips/${trip.id}/claims/${claim}/approve`, {
      headers: headers(world, owner),
      data: { operationId },
    });

  const [winner, loser] = await contend(
    world,
    trip.id,
    () => approve(firstClaim, firstId),
    () => approve(secondClaim, randomUUID()),
  );
  expect(winner!.status()).toBe(200);
  expect(loser!.status()).toBe(409);
  expect(await loser!.json()).toMatchObject({ code: 'CLAIM_UNAVAILABLE' });
  expect(
    (await world.db.query('SELECT id, state FROM trip_member_claims WHERE trip_id=$1', [trip.id]))
      .rows,
  ).toEqual(
    expect.arrayContaining([
      { id: firstClaim, state: 'approved' },
      { id: secondClaim, state: 'pending' },
    ]),
  );
  expect(
    (
      await world.db.query('SELECT id FROM trip_shares WHERE trip_id=$1 AND linked_member_id=$2', [
        trip.id,
        memberId,
      ])
    ).rows,
  ).toEqual([{ id: firstShare.shareId }]);
  expect(await receipts(world, trip.id)).toEqual([
    { operation_id: firstId, kind: 'approve_claim', result_id: firstClaim },
  ]);
});

for (const first of ['expense', 'remove', 'retry'] as const) {
  test(`expense commands serialize with ${first === 'retry' ? 'their own retry' : 'revocation'}, first command ${first}`, async ({
    world,
  }) => {
    const owner = await seedIdentity(world);
    const trip = await seedTrip(world, 'Expense race');
    const collaborator = await seedIdentity(world, 'Collaborator');
    const { shareId } = await seedShare(world, trip, collaborator);
    const [{ id: memberId }] = (
      await world.db.query("SELECT id FROM trip_members WHERE trip_id=$1 AND role='owner'", [
        trip.id,
      ])
    ).rows;
    const expenseId = randomUUID();
    const operationId = randomUUID();
    const removeId = randomUUID();
    const add = () =>
      world.api.post(`/api/trips/${trip.id}/expenses`, {
        headers: headers(world, collaborator, operationId),
        data: {
          id: expenseId,
          item: 'Ticket',
          amount: '100',
          currencyCode: 'JPY',
          spentOn: '2026-10-12',
          payerMemberId: memberId,
          shareMemberIds: [memberId],
        },
      });
    const remove = () =>
      world.api.delete(`/api/trips/${trip.id}/shares/${shareId}`, {
        headers: headers(world, owner, removeId),
      });
    const [winner, follower] = await contend(
      world,
      trip.id,
      first === 'remove' ? remove : add,
      first === 'expense' ? remove : add,
    );
    expect(winner!.status()).toBe(first === 'remove' ? 204 : 201);
    expect(follower!.status()).toBe({ expense: 204, remove: 404, retry: 200 }[first]);
    if (first === 'retry') {
      expect(await follower!.json()).toEqual({
        operationId,
        kind: 'create_expense',
        resourceId: expenseId,
        committedAt: expect.any(String),
      });
    }
    const committed = first !== 'remove';
    expect(
      (
        await world.db.query(
          'SELECT id, creator_account_id, revision FROM expenses WHERE trip_id=$1',
          [trip.id],
        )
      ).rows,
    ).toEqual(
      committed ? [{ id: expenseId, creator_account_id: collaborator.id, revision: '0' }] : [],
    );
    expect(
      (await world.db.query('SELECT ended_at FROM trip_shares WHERE id=$1', [shareId])).rows,
    ).toEqual([{ ended_at: first === 'retry' ? null : expect.any(Date) }]);
    const expected = [
      ...(committed
        ? [{ operation_id: operationId, kind: 'create_expense', result_id: expenseId }]
        : []),
      ...(first !== 'retry'
        ? [{ operation_id: removeId, kind: 'end_share', result_id: shareId }]
        : []),
    ];
    const actual = await receipts(world, trip.id);
    expect(actual).toHaveLength(expected.length);
    expect(actual).toEqual(expect.arrayContaining(expected));
  });
}
