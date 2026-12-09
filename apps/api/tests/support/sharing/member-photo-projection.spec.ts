import { randomUUID } from 'node:crypto';
import type { TripMember } from '../../../src/modules/members/index.js';
import { test, expect } from '../fixtures.js';
import { callApi, seedIdentity } from '../seed.js';
import { seedShare, seedSharedMemberPhotos } from './share-fixture.js';

test('member list and detail resolve the same photos for an unclaimed reader', async ({
  world,
}) => {
  const fixture = await seedSharedMemberPhotos(world);
  const reader = await seedIdentity(world, '未認領協作者');
  await seedShare(world, fixture.trip, reader);
  const path = `/api/trips/${fixture.trip.id}/members`;
  const { ownerMemberId, linkedMemberId, unlinkedMemberId, photos } = fixture;
  await world.db.query('UPDATE trip_members SET is_active=false WHERE id=$1', [linkedMemberId]);

  const list = await callApi(world, 'GET', path, undefined, reader.name);
  expect(list.status()).toBe(200);
  const { items } = (await list.json()) as { items: TripMember[] };
  expect(items.map(({ id }) => id)).toEqual([
    ownerMemberId,
    ...[linkedMemberId, unlinkedMemberId].sort(),
  ]);
  expect(items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: ownerMemberId, avatarUrl: photos.owner }),
      expect.objectContaining({
        id: linkedMemberId,
        avatarUrl: photos.collaborator,
        isActive: false,
      }),
    ]),
  );
  for (const member of items) {
    const detail = await callApi(world, 'GET', `${path}/${member.id}`, undefined, reader.name);
    expect(detail.status()).toBe(200);
    const result = (await detail.json()) as TripMember;
    expect(result.avatarUrl).toBe(member.avatarUrl);
    if (member.id === unlinkedMemberId) expect(result).not.toHaveProperty('avatarUrl');
  }

  for (const image of [null, 'http://images.example.test/photo.png', 'https:///broken']) {
    await world.db.query('UPDATE auth."user" SET image=$2 WHERE id=$1', [
      fixture.collaborator.id,
      image,
    ]);
    const updated = await callApi(world, 'GET', path, undefined, reader.name);
    expect(updated.status()).toBe(200);
    const { items: members } = (await updated.json()) as { items: TripMember[] };
    expect(members.find(({ id }) => id === linkedMemberId)).not.toHaveProperty('avatarUrl');
    const detail = await callApi(world, 'GET', `${path}/${linkedMemberId}`, undefined, reader.name);
    expect(detail.status()).toBe(200);
    expect(await detail.json()).not.toHaveProperty('avatarUrl');
  }
});

test('revoked sessions cannot read and owner retains the unlinked historical member', async ({
  world,
}) => {
  const fixture = await seedSharedMemberPhotos(world);
  const root = `/api/trips/${fixture.trip.id}`;
  const members = root + '/members';
  const detail = `${members}/${fixture.linkedMemberId}`;

  const revoked = await world.api.delete(`${root}/shares/${fixture.shareId}`, {
    headers: {
      cookie: fixture.owner.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': randomUUID(),
    },
  });
  expect(revoked.status()).toBe(204);

  for (const path of [members, detail]) {
    expect((await callApi(world, 'GET', path, undefined, null)).status()).toBe(401);
    expect((await callApi(world, 'GET', path, undefined, fixture.collaborator.name)).status()).toBe(
      404,
    );
  }
  const list = await callApi(world, 'GET', members, undefined, fixture.owner.name);
  expect(list.status()).toBe(200);
  const { items } = (await list.json()) as { items: TripMember[] };
  const formerMember = items.find(({ id }) => id === fixture.linkedMemberId);
  expect(formerMember?.id).toBe(fixture.linkedMemberId);
  expect(formerMember).not.toHaveProperty('avatarUrl');
  const member = await callApi(world, 'GET', detail, undefined, fixture.owner.name);
  expect(member.status()).toBe(200);
  expect(await member.json()).not.toHaveProperty('avatarUrl');
});

test('member writes keep their response contract and reject a supplied avatar URL', async ({
  world,
}) => {
  const { trip, owner, photos } = await seedSharedMemberPhotos(world);
  const path = `/api/trips/${trip.id}/members`;
  const body = { id: randomUUID(), name: '新旅伴' };
  const create = await callApi(
    world,
    'POST',
    path,
    { ...body, avatarUrl: photos.owner },
    owner.name,
  );
  expect(create.status()).toBe(400);
  const created = await callApi(world, 'POST', path, body, owner.name);
  expect(created.status()).toBe(201);
  const original = await created.json();
  expect(original).toMatchObject(body);
  expect(original).not.toHaveProperty('avatarUrl');
  const detail = `${path}/${body.id}`;
  const patch = await callApi(
    world,
    'PATCH',
    detail,
    { name: '已更新', avatarUrl: photos.owner },
    owner.name,
  );
  expect(patch.status()).toBe(400);
  const updated = await callApi(world, 'PATCH', detail, { name: '已更新' }, owner.name);
  expect(updated.status()).toBe(200);
  const result = await updated.json();
  expect(result).toMatchObject({ id: body.id, name: '已更新' });
  expect(result).not.toHaveProperty('avatarUrl');
});
