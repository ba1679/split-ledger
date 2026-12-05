import { randomUUID } from 'node:crypto';
import { test, expect } from '../fixtures.js';
import { callApi, seedIdentity, seedTrip, type SeedTrip } from '../seed.js';
import type { Identity, LedgerWorld } from '../world.js';
import { startGoogleSession } from './google-session.js';
import { seedPendingInvitation, seedShare } from './share-fixture.js';

function headers(world: LedgerWorld, account: Identity) {
  return { origin: world.get<string>('webOrigin'), cookie: account.cookie };
}

function accept(world: LedgerWorld, account: Identity, token: string, operationId = randomUUID()) {
  return world.api.post('/api/invitations/accept', {
    headers: headers(world, account),
    data: { token, operationId },
  });
}

async function join(world: LedgerWorld, trip: SeedTrip, account: Identity) {
  const invitation = await seedPendingInvitation(world, trip, account);
  const response = await accept(world, account, invitation.token);
  expect(response.status()).toBe(201);

  return (await response.json()) as { id: string; linkedMemberId: string | null };
}

function leave(world: LedgerWorld, trip: SeedTrip, account: Identity) {
  return world.api.post(`/api/trips/${trip.id}/leave`, {
    headers: headers(world, account),
    data: { operationId: randomUUID() },
  });
}

test('returning by new invitation keeps the original shares and remaining debt across a Google email change', async ({
  world,
}) => {
  const account = await startGoogleSession(world, 'Returning member');
  const trip = await seedTrip(world, 'Original accounting');
  const base = `/api/trips/${trip.id}`;
  const owner = world.users.get('甲')!;
  const ownerMemberId = (await (await callApi(world, 'GET', base)).json()).ownerMemberId as string;

  const original = await join(world, trip, account);
  expect(original.linkedMemberId).toEqual(expect.any(String));
  const expenseId = randomUUID();
  const expense = await world.api.post(`${base}/expenses`, {
    headers: { ...headers(world, owner), 'X-Operation-Id': randomUUID() },
    data: {
      id: expenseId,
      item: 'Train ticket',
      spentOn: '2027-03-11',
      amount: '1000',
      currencyCode: 'JPY',
      payerMemberId: ownerMemberId,
      shareMemberIds: [ownerMemberId, original.linkedMemberId],
    },
  });
  expect(expense.status()).toBe(201);
  const repayment = await callApi(world, 'POST', `${base}/repayments`, {
    id: randomUUID(),
    payerMemberId: original.linkedMemberId,
    payeeMemberId: ownerMemberId,
    amount: '100',
    currencyCode: 'JPY',
    paidOn: '2027-03-11',
  });
  expect(repayment.status()).toBe(201);

  expect((await leave(world, trip, account)).status()).toBe(204);
  expect((await world.api.get(base, { headers: headers(world, account) })).status()).toBe(404);
  // The returning identity takes priority over a newly available ordinary claim.
  const candidateId = randomUUID();
  expect(
    (
      await callApi(world, 'POST', `${base}/members`, { id: candidateId, name: 'Other companion' })
    ).status(),
  ).toBe(201);

  const returning = await startGoogleSession(world, 'Returning member', {
    email: `returning-${world.namespace}@example.test`,
    name: account.name,
  });
  expect(returning.id).toBe(account.id);
  const invitation = await seedPendingInvitation(world, trip, returning);
  const operationId = randomUUID();
  const accepted = await accept(world, returning, invitation.token, operationId);
  expect(accepted.status()).toBe(201);
  const current = await accepted.json();
  expect(current).toMatchObject({ linkedMemberId: original.linkedMemberId });
  expect(current.id).not.toBe(original.id);
  const replay = await accept(world, returning, invitation.token, operationId);
  expect(replay.status()).toBe(200);
  expect(await replay.json()).toMatchObject({ operationId, resourceId: current.id });

  const access = await world.api.get(base, { headers: headers(world, returning) });
  expect(await access.json()).toMatchObject({
    access: { activeShareId: current.id, linkedMemberId: original.linkedMemberId },
  });
  const totals = await world.api.get(`${base}/totals?scope=personal`, {
    headers: headers(world, returning),
  });
  expect(await totals.json()).toEqual({
    totals: [{ currencyCode: 'JPY', amount: { numerator: '500', denominator: '1', minorUnit: 0 } }],
  });
  const settlement = await world.api.get(`${base}/settlement`, {
    headers: headers(world, returning),
  });
  expect(await settlement.json()).toMatchObject({
    arrangements: [
      {
        debtorMemberId: original.linkedMemberId,
        creditorMemberId: ownerMemberId,
        currencyCode: 'JPY',
        amount: { numerator: '400', denominator: '1', minorUnit: 0 },
      },
    ],
  });
  expect(
    (
      await world.db.query('SELECT id FROM trip_members WHERE trip_id=$1 AND auto_created', [
        trip.id,
      ])
    ).rows,
  ).toEqual([{ id: original.linkedMemberId }]);
  expect(
    (
      await world.db.query(
        'SELECT linked_member_id, former_linked_member_id, ended_at FROM trip_shares WHERE id=$1',
        [original.id],
      )
    ).rows,
  ).toEqual([
    {
      linked_member_id: null,
      former_linked_member_id: original.linkedMemberId,
      ended_at: expect.any(Date),
    },
  ]);
});

test('historical links are scoped to the original account and trip', async ({ world }) => {
  const account = await seedIdentity(world, 'Returning member');
  const otherAccount = await seedIdentity(world, 'Another member');
  const trip = await seedTrip(world, 'Original trip');
  const otherTrip = await seedTrip(world, 'Another trip');
  const original = await join(world, trip, account);
  expect(original.linkedMemberId).toEqual(expect.any(String));
  expect((await leave(world, trip, account)).status()).toBe(204);

  const otherMember = await join(world, trip, otherAccount);
  const otherLedger = await join(world, otherTrip, account);
  expect(otherMember.linkedMemberId).toEqual(expect.any(String));
  expect(otherLedger.linkedMemberId).toEqual(expect.any(String));
  expect(otherMember.linkedMemberId).not.toBe(original.linkedMemberId);
  expect(otherLedger.linkedMemberId).not.toBe(original.linkedMemberId);
  expect((await join(world, trip, account)).linkedMemberId).toBe(original.linkedMemberId);
});

for (const unavailable of ['disabled', 'occupied', 'deleted'] as const) {
  test(`a ${unavailable} original companion falls back to an ordinary claim`, async ({ world }) => {
    const account = await seedIdentity(world, 'Returning member');
    const trip = await seedTrip(world, 'Original trip');
    const original = await join(world, trip, account);
    expect(original.linkedMemberId).toEqual(expect.any(String));
    const base = `/api/trips/${trip.id}`;
    const member = `${base}/members/${original.linkedMemberId}`;
    const removed = await world.api.delete(`${base}/shares/${original.id}`, {
      headers: { ...headers(world, world.users.get('甲')!), 'X-Operation-Id': randomUUID() },
    });
    expect(removed.status()).toBe(204);

    if (unavailable === 'disabled') {
      expect((await callApi(world, 'PATCH', member, { isActive: false })).status()).toBe(200);
    } else if (unavailable === 'occupied') {
      const occupied = await seedShare(world, trip, await seedIdentity(world, 'Another member'));
      await world.db.query('UPDATE trip_shares SET linked_member_id=$1 WHERE id=$2', [
        original.linkedMemberId,
        occupied.shareId,
      ]);
    } else {
      expect((await callApi(world, 'DELETE', member)).status()).toBe(204);
    }

    const candidate = { id: randomUUID(), name: 'Ordinary companion' };
    expect((await callApi(world, 'POST', `${base}/members`, candidate)).status()).toBe(201);
    expect((await join(world, trip, account)).linkedMemberId).toBeNull();
    const choices = await world.api.get(`${base}/claimable-members`, {
      headers: headers(world, account),
    });
    expect(await choices.json()).toEqual({ items: [candidate] });
  });
}

test('an ended legacy share without recorded companion history does not guess from the Google name', async ({
  world,
}) => {
  const account = await seedIdentity(world, 'Returning member');
  const trip = await seedTrip(world, 'Original trip');
  const original = await join(world, trip, account);
  expect(original.linkedMemberId).toEqual(expect.any(String));
  // Rows already ended before migration have no surviving link to backfill.
  await world.db.query('UPDATE trip_shares SET ended_at=now(), linked_member_id=NULL WHERE id=$1', [
    original.id,
  ]);
  const returned = await join(world, trip, account);
  expect(returned.linkedMemberId).toEqual(expect.any(String));
  expect(returned.linkedMemberId).not.toBe(original.linkedMemberId);
});

test('a companion created during a later join does not become the first-join identity', async ({
  world,
}) => {
  const account = await seedIdentity(world, 'Returning member');
  const trip = await seedTrip(world, 'Original trip');
  const base = `/api/trips/${trip.id}`;
  const ordinary = { id: randomUUID(), name: 'First companion' };
  expect((await callApi(world, 'POST', `${base}/members`, ordinary)).status()).toBe(201);
  expect((await join(world, trip, account)).linkedMemberId).toBeNull();
  const linked = await world.api.post(`${base}/companion-link`, {
    headers: headers(world, account),
    data: { operationId: randomUUID(), memberId: ordinary.id },
  });
  expect(linked.status()).toBe(200);
  expect((await leave(world, trip, account)).status()).toBe(204);
  expect(
    (await callApi(world, 'PATCH', `${base}/members/${ordinary.id}`, { isActive: false })).status(),
  ).toBe(200);

  const later = await join(world, trip, account);
  expect(later.linkedMemberId).toEqual(expect.any(String));
  expect((await leave(world, trip, account)).status()).toBe(204);

  const recoveredChoice = { id: randomUUID(), name: 'Available companion' };
  expect((await callApi(world, 'POST', `${base}/members`, recoveredChoice)).status()).toBe(201);
  expect((await join(world, trip, account)).linkedMemberId).toBeNull();
});

test('a companion created during later identity setup was not created by accepting the first invite', async ({
  world,
}) => {
  const account = await seedIdentity(world, 'Returning member');
  const trip = await seedTrip(world, 'Original trip');
  const base = `/api/trips/${trip.id}`;
  const option = { id: randomUUID(), name: 'Original option' };
  expect((await callApi(world, 'POST', `${base}/members`, option)).status()).toBe(201);
  expect((await join(world, trip, account)).linkedMemberId).toBeNull();
  expect(
    (await callApi(world, 'PATCH', `${base}/members/${option.id}`, { isActive: false })).status(),
  ).toBe(200);

  const setup = await world.api.post(`${base}/companion-link`, {
    headers: headers(world, account),
    data: { operationId: randomUUID() },
  });
  expect(setup.status()).toBe(200);
  expect(await setup.json()).toMatchObject({ resourceId: expect.any(String) });
  expect((await leave(world, trip, account)).status()).toBe(204);

  expect(
    (await callApi(world, 'PATCH', `${base}/members/${option.id}`, { isActive: true })).status(),
  ).toBe(200);
  expect((await join(world, trip, account)).linkedMemberId).toBeNull();
});
