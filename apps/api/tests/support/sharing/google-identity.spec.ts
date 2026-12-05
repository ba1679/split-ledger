import { randomUUID } from 'node:crypto';
import { test, expect } from '../fixtures.js';
import { seedIdentity, seedTrip } from '../seed.js';
import { startGoogleSession } from './google-session.js';
import { seedPendingInvitation, seedShare } from './share-fixture.js';

test('signing in again updates the Google identity used for shared invitation and companion linking', async ({
  world,
}) => {
  const original = await startGoogleSession(world, 'Invitee');
  const trip = await seedTrip(world, 'Updated Google profile');
  const oldTrip = await seedTrip(world, 'Original Google profile');
  const latest = {
    ...original,
    name: 'Updated name',
    email: `updated-${world.namespace}@example.test`,
  };
  const oldInvitation = await seedPendingInvitation(world, oldTrip, original);
  const newInvitation = await seedPendingInvitation(world, trip, latest);
  const memberId = randomUUID();
  await world.db.query(
    "INSERT INTO trip_members(id,owner_id,trip_id,role,name,is_active) VALUES($1,$2,$3,'companion','Original companion',true)",
    [memberId, trip.owner_id, trip.id],
  );

  const refreshed = await startGoogleSession(world, 'Invitee', {
    name: latest.name,
    email: latest.email,
  });
  expect(refreshed.id).toBe(original.id);
  const headers = { origin: world.get<string>('webOrigin'), cookie: refreshed.cookie };
  const previousAddress = await world.api.post('/api/invitations/preview', {
    headers,
    data: { token: oldInvitation.token },
  });
  expect(previousAddress.status()).toBe(404);
  const accepted = await world.api.post('/api/invitations/accept', {
    headers,
    data: { token: newInvitation.token, operationId: randomUUID() },
  });
  expect(accepted.status()).toBe(201);
  const linked = await world.api.post(`/api/trips/${trip.id}/companion-link`, {
    headers,
    data: { memberId, operationId: randomUUID() },
  });
  expect(linked.status()).toBe(200);
  expect(await linked.json()).toMatchObject({ resourceId: memberId });
  expect(
    (await world.db.query('SELECT name FROM trip_members WHERE id=$1', [memberId])).rows,
  ).toEqual([{ name: latest.name }]);
});

test('shared ledger reads and access denials both disable HTTP caching', async ({ world }) => {
  const collaborator = await seedIdentity(world, 'Invitee');
  const outsider = await seedIdentity(world, 'Other account');
  const trip = await seedTrip(world, 'Private shared accounting');
  await seedShare(world, trip, collaborator);
  const base = `/api/trips/${trip.id}`;

  for (const url of [
    '/api/trips',
    base,
    `${base}/expenses?limit=5`,
    `${base}/members`,
    `${base}/expense-analysis`,
    `${base}/settlement`,
    `${base}/repayments`,
  ]) {
    const response = await world.api.get(url, { headers: { cookie: collaborator.cookie } });
    expect(response.status(), url).toBe(200);
    expect(response.headers()['cache-control'], url).toContain('no-store');
  }

  const denied = await world.api.get(`${base}/expenses`, { headers: { cookie: outsider.cookie } });
  expect(denied.status()).toBe(404);
  expect(denied.headers()['cache-control']).toContain('no-store');
});
