import { randomUUID } from 'node:crypto';
import { callApi } from '../../support/seed.js';
import type { LedgerWorld } from '../../support/world.js';
import { Given, When, Then, expect } from '../../support/fixtures.js';
import { seedSharedMemberPhotos } from '../../support/sharing/share-fixture.js';

type PhotosFixture = Awaited<ReturnType<typeof seedSharedMemberPhotos>>;
const fixtureKey = 'members:photos';

Given('旅行中有兩名同名旅伴，僅其中一人已連結有照片的帳號', async ({ world }) => {
  const fixture: PhotosFixture = await seedSharedMemberPhotos(world);
  world.set(fixtureKey, fixture);
});

async function readPhotoSources(world: LedgerWorld, fixture: PhotosFixture) {
  const shares = await world.db.query(
    'SELECT linked_member_id, ended_at, former_linked_member_id FROM trip_shares WHERE id=$1',
    [fixture.shareId],
  );
  const accounts = await world.db.query(
    'SELECT id, image FROM auth."user" WHERE id IN ($1,$2,$3) ORDER BY id',
    [fixture.owner.id, fixture.collaborator.id, fixture.outsider.id],
  );

  return { shares: shares.rows, accounts: accounts.rows };
}

When('有效協作者查看該旅行的成員頭像', async ({ world }) => {
  const fixture = world.get<PhotosFixture>(fixtureKey);
  const before = await readPhotoSources(world, fixture);
  await callApi(
    world,
    'GET',
    `/api/trips/${fixture.trip.id}/members`,
    undefined,
    fixture.collaborator.name,
  );
  expect(await readPhotoSources(world, fixture)).toEqual(before);
});

Then('頭像只對應到該旅行實際連結的帳號', async ({ world }) => {
  const { ownerMemberId, linkedMemberId, unlinkedMemberId, photos } =
    world.get<PhotosFixture>(fixtureKey);
  expect(world.response!.status()).toBe(200);
  const { items } = (await world.response!.json()) as {
    items: { id: string; name: string; avatarUrl?: string }[];
  };
  expect(items.map(({ id }) => id).sort()).toEqual(
    [ownerMemberId, linkedMemberId, unlinkedMemberId].sort(),
  );
  const byId = new Map(items.map((member) => [member.id, member]));
  expect(byId.get(linkedMemberId)?.name).toBe(byId.get(unlinkedMemberId)?.name);
  expect(byId.get(ownerMemberId)?.avatarUrl).toBe(photos.owner);
  expect(byId.get(linkedMemberId)?.avatarUrl).toBe(photos.collaborator);
  expect(byId.get(unlinkedMemberId)).not.toHaveProperty('avatarUrl');
});

Given('協作者已失去該旅行的存取權', async ({ world }) => {
  const fixture = world.get<PhotosFixture>(fixtureKey);
  const response = await world.api.delete(
    `/api/trips/${fixture.trip.id}/shares/${fixture.shareId}`,
    {
      headers: {
        cookie: fixture.owner.cookie,
        origin: world.get<string>('webOrigin'),
        'X-Operation-Id': randomUUID(),
      },
    },
  );
  expect(response.status()).toBe(204);
  const sources = await readPhotoSources(world, fixture);
  expect(sources.shares).toEqual([
    {
      ended_at: expect.any(Date),
      linked_member_id: null,
      former_linked_member_id: fixture.linkedMemberId,
    },
  ]);
  world.set('members:photos:revoked', sources);
});

When('原協作者查看該旅行的成員頭像', async ({ world }) => {
  const fixture = world.get<PhotosFixture>(fixtureKey);
  await callApi(
    world,
    'GET',
    `/api/trips/${fixture.trip.id}/members`,
    undefined,
    fixture.collaborator.name,
  );
});

Then('成員讀取被拒且未揭露頭像', async ({ world }) => {
  const fixture = world.get<PhotosFixture>(fixtureKey);
  const response = world.response!;
  expect(response.status()).toBe(404);
  expect(await response.json()).toEqual({ code: 'NOT_FOUND', message: '找不到這筆資料。' });
  expect(await readPhotoSources(world, fixture)).toEqual(world.get('members:photos:revoked'));
});
