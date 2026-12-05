import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { expect, Given, Then, When } from '../../support/fixtures.js';
import { body, status } from '../../support/backend.js';
import {
  callApi,
  requireProductTable,
  seedIdentity,
  seedTrip,
  type SeedTrip,
} from '../../support/seed.js';
import { startGoogleSession } from '../../support/sharing/google-session.js';
import type { LedgerWorld } from '../../support/world.js';

Given('甲擁有尚未與乙共享的日本旅行', async ({ world }) => {
  const trip = await seedTrip(world, '日本旅行');
  await seedIdentity(world, '乙');

  const result = await world.db.query('SELECT owner_id, deleted_at FROM trips WHERE id=$1', [
    trip.id,
  ]);
  expect(result.rows).toEqual([{ owner_id: world.users.get('甲')!.id, deleted_at: null }]);

  world.sharing.invitations.set('原邀請', {
    id: randomUUID(),
    token: randomBytes(32).toString('base64url'),
  });
});

When('甲為乙建立日本旅行邀請', async ({ world }) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  const invitation = world.sharing.invitations.get('原邀請')!;

  await callApi(world, 'POST', `/api/trips/${trip.id}/invitations`, {
    ...invitation,
    invitedEmail: world.users.get('乙')!.email,
    operationId: randomUUID(),
  });
});

Then('只保存一份指定乙的待接受邀請', async ({ world }) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  const invitation = world.sharing.invitations.get('原邀請')!;
  const invitedEmail = world.users.get('乙')!.email;

  status(world, 201);
  expect(await body(world)).toEqual({
    id: invitation.id,
    tripId: trip.id,
    invitedEmail,
    state: 'pending',
    createdAt: expect.any(String),
    acceptedAt: null,
    revokedAt: null,
  });

  const invitations = await world.db.query(
    'SELECT id, owner_id, invited_email, token_digest, accepted_at, revoked_at FROM trip_invitations WHERE trip_id=$1',
    [trip.id],
  );
  expect(invitations.rows).toEqual([
    {
      id: invitation.id,
      owner_id: trip.owner_id,
      invited_email: invitedEmail,
      token_digest: createHash('sha256').update(invitation.token).digest(),
      accepted_at: null,
      revoked_at: null,
    },
  ]);
  const shares = await world.db.query('SELECT id FROM trip_shares WHERE trip_id=$1', [trip.id]);
  expect(shares.rows).toEqual([]);
});

Given('甲已為乙的 Google 帳號建立日本旅行的待接受邀請', async ({ world }) => {
  const trip = await seedTrip(world, '日本旅行');
  const invitee = await startGoogleSession(world, '乙');
  const other = await startGoogleSession(world, '丙');
  expect(other.email).not.toBe(invitee.email);
  world.users.set('乙', invitee);
  world.users.set('丙', other);
  await world.db.query(
    "INSERT INTO trip_members (id, owner_id, trip_id, role, name, is_active, created_at, updated_at) VALUES ($1,$2,$3,'companion',$4,true,now(),now())",
    [randomUUID(), trip.owner_id, trip.id, other.name],
  );
  const invitation = { id: randomUUID(), token: randomBytes(32).toString('base64url') };
  world.sharing.invitations.set('原邀請', invitation);

  await requireProductTable(world, 'trip_invitations');
  await world.db.query(
    `INSERT INTO trip_invitations
     (id, owner_id, trip_id, invited_email, invited_email_key, token_digest, created_at)
     VALUES ($1,$2,$3,$4,$4,$5,now())`,
    [
      invitation.id,
      trip.owner_id,
      trip.id,
      invitee.email,
      createHash('sha256').update(invitation.token).digest(),
    ],
  );
  await requireProductTable(world, 'trip_shares');
  const shares = await world.db.query('SELECT id FROM trip_shares WHERE trip_id=$1', [trip.id]);
  expect(shares.rows).toEqual([]);
});

When('甲查閱日本旅行邀請清單', async ({ world }) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');

  await callApi(world, 'GET', `/api/trips/${trip.id}/invitations`);
});

Then('邀請清單包含指定乙的待接受摘要', async ({ world }) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  const invitation = world.sharing.invitations.get('原邀請')!;

  status(world, 200);
  expect(await body(world)).toEqual({
    items: [
      {
        id: invitation.id,
        tripId: trip.id,
        invitedEmail: world.users.get('乙')!.email,
        state: 'pending',
        createdAt: expect.any(String),
        acceptedAt: null,
        revokedAt: null,
      },
    ],
  });
});

When('帳號{string}預覽日本旅行的原邀請', async ({ world }, account: string) => {
  expect(world.users.has(account)).toBe(true);
  const { token } = world.sharing.invitations.get('原邀請')!;

  await callApi(world, 'POST', '/api/invitations/preview', { token }, account);
});

Then('原邀請預覽的結果為{string}', async ({ world }, outcome: string) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  const { id } = world.sharing.invitations.get('原邀請')!;

  if (outcome === '待接受') {
    status(world, 200);
    expect(world.response!.headers()['cache-control']).toContain('no-store');
    expect(await body(world)).toEqual({ tripId: trip.id, tripName: trip.name, state: 'pending' });
  } else {
    expect(outcome).toBe('找不到');
    status(world, 404);
    const result = await body(world);
    expect(result).toEqual({ code: 'NOT_FOUND', message: expect.any(String) });
    expect(result.message).not.toContain(trip.name);
    expect(result.message).not.toContain(trip.id);
  }

  const invitations = await world.db.query(
    'SELECT accepted_at, revoked_at FROM trip_invitations WHERE id=$1',
    [id],
  );
  expect(invitations.rows).toEqual([{ accepted_at: null, revoked_at: null }]);
  const shares = await world.db.query('SELECT id FROM trip_shares WHERE trip_id=$1', [trip.id]);
  expect(shares.rows).toEqual([]);
});

Given('乙已接受日本旅行邀請且使用同一 Google 帳號的另一個 session', async ({ world }) => {
  const trip = await seedTrip(world, '日本旅行');
  const first = await startGoogleSession(world, '乙');
  const second = await startGoogleSession(world, '乙');
  expect(second.id).toBe(first.id);
  expect(second.cookie).not.toBe(first.cookie);
  world.users.set('乙', first);
  world.users.set('乙再登入', second);
  const invitation = { id: randomUUID(), token: randomBytes(32).toString('base64url') };
  world.sharing.invitations.set('原邀請', invitation);
  await requireProductTable(world, 'trip_invitations');
  await requireProductTable(world, 'trip_shares');

  await world.db.query(
    `WITH accepted AS (
       INSERT INTO trip_invitations
         (id, owner_id, trip_id, invited_email, invited_email_key, token_digest, created_at, accepted_at)
       VALUES ($1,$2,$3,$4,$4,$5,now(),now()) RETURNING id, owner_id, trip_id
     )
     INSERT INTO trip_shares (id, owner_id, trip_id, account_id, invitation_id, joined_at)
     SELECT $6, owner_id, trip_id, $7, id, now() FROM accepted`,
    [
      invitation.id,
      trip.owner_id,
      trip.id,
      first.email,
      createHash('sha256').update(invitation.token).digest(),
      randomUUID(),
      first.id,
    ],
  );
});

When('乙以同一 Google 帳號重新登入後預覽已接受邀請', async ({ world }) => {
  expect(world.users.has('乙再登入')).toBe(true);
  const { token } = world.sharing.invitations.get('原邀請')!;

  await callApi(world, 'POST', '/api/invitations/preview', { token }, '乙再登入');
});

Then('原邀請指向同一趟已加入的旅行', async ({ world }) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  const { id } = world.sharing.invitations.get('原邀請')!;

  status(world, 200);
  expect(world.response!.headers()['cache-control']).toContain('no-store');
  expect(await body(world)).toEqual({ tripId: trip.id, tripName: trip.name, state: 'accepted' });

  const shares = await world.db.query(
    'SELECT account_id, invitation_id, ended_at FROM trip_shares WHERE trip_id=$1',
    [trip.id],
  );
  expect(shares.rows).toEqual([
    {
      account_id: world.users.get('乙')!.id,
      invitation_id: id,
      ended_at: null,
    },
  ]);
});

async function readInvitationScope(world: LedgerWorld) {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  const invitations = await world.db.query(
    'SELECT id, accepted_at, revoked_at FROM trip_invitations WHERE trip_id=$1 ORDER BY id',
    [trip.id],
  );
  const shares = await world.db.query(
    'SELECT id, account_id, invitation_id, linked_member_id, ended_at FROM trip_shares WHERE trip_id=$1 ORDER BY id',
    [trip.id],
  );

  await requireProductTable(world, 'shared_operation_receipts');
  const receipts = await world.db.query(
    'SELECT * FROM shared_operation_receipts WHERE trip_id=$1 ORDER BY actor_account_id, operation_id',
    [trip.id],
  );

  return { invitations: invitations.rows, shares: shares.rows, receipts: receipts.rows };
}

When('帳號{string}接受日本旅行的原邀請', async ({ world }, account: string) => {
  expect(world.users.has(account)).toBe(true);
  const { token } = world.sharing.invitations.get('原邀請')!;
  world.set('sharing:beforeAccept', await readInvitationScope(world));

  await callApi(
    world,
    'POST',
    '/api/invitations/accept',
    { token, operationId: randomUUID() },
    account,
  );
});

Then('接受原邀請的結果為{string}', async ({ world }, outcome: string) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  const { id } = world.sharing.invitations.get('原邀請')!;

  if (outcome === '成功') {
    const invitee = world.users.get('乙')!;
    status(world, 201);
    expect(world.response!.headers()['cache-control']).toContain('no-store');
    const result = await body<{ id: string }>(world);
    expect(result).toEqual({
      id: expect.any(String),
      tripId: trip.id,
      accountId: invitee.id,
      accountName: invitee.name,
      invitedEmail: invitee.email,
      linkedMemberId: null,
      joinedAt: expect.any(String),
    });

    const after = await readInvitationScope(world);
    expect(after.invitations).toEqual([{ id, accepted_at: expect.any(Date), revoked_at: null }]);
    expect(after.shares).toEqual([
      {
        id: result.id,
        account_id: invitee.id,
        invitation_id: id,
        linked_member_id: null,
        ended_at: null,
      },
    ]);
  } else {
    expect(outcome).toBe('找不到');
    status(world, 404);
    const denied = await body(world);
    expect(denied).toEqual({ code: 'NOT_FOUND', message: expect.any(String) });
    expect(denied.message).not.toContain(trip.name);
    expect(denied.message).not.toContain(trip.id);
    expect(await readInvitationScope(world)).toEqual(world.get('sharing:beforeAccept'));
  }
});

When('甲撤回日本旅行的原邀請', async ({ world }) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  const { id } = world.sharing.invitations.get('原邀請')!;

  world.response = await world.api.delete(`/api/trips/${trip.id}/invitations/${id}`, {
    headers: {
      cookie: world.users.get('甲')!.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': randomUUID(),
    },
  });
});

Then('待接受邀請變成已撤回且沒有共享關係', async ({ world }) => {
  const { id } = world.sharing.invitations.get('原邀請')!;
  status(world, 204);

  const after = await readInvitationScope(world);
  expect(after.invitations).toEqual([{ id, accepted_at: null, revoked_at: expect.any(Date) }]);
  expect(after.shares).toEqual([]);
});

Given('乙的日本旅行邀請已被撤回', async ({ world }) => {
  const trip = await seedTrip(world, '日本旅行');
  const invitee = await startGoogleSession(world, '乙');
  world.users.set('乙', invitee);
  const invitation = { id: randomUUID(), token: randomBytes(32).toString('base64url') };
  world.sharing.invitations.set('原邀請', invitation);
  await requireProductTable(world, 'trip_invitations');
  await requireProductTable(world, 'trip_shares');

  await world.db.query(
    `INSERT INTO trip_invitations
       (id, owner_id, trip_id, invited_email, invited_email_key, token_digest, created_at, revoked_at)
     VALUES ($1,$2,$3,$4,$4,$5,now(),now())`,
    [
      invitation.id,
      trip.owner_id,
      trip.id,
      invitee.email,
      createHash('sha256').update(invitation.token).digest(),
    ],
  );

  const before = await readInvitationScope(world);
  expect(before.shares).toEqual([]);
  world.set('sharing:revokedBefore', before);
});

When('乙預覽已撤回的日本旅行邀請', async ({ world }) => {
  const { token } = world.sharing.invitations.get('原邀請')!;

  await callApi(world, 'POST', '/api/invitations/preview', { token }, '乙');
});

Then('預覽回覆邀請不可用且沒有帳本資料', async ({ world }) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  status(world, 409);
  const denied = await body(world);
  expect(denied).toEqual({ code: 'INVITATION_UNAVAILABLE', message: expect.any(String) });
  expect(denied.message).not.toContain(trip.id);
  expect(denied.message).not.toContain(trip.name);
  expect(await readInvitationScope(world)).toEqual(world.get('sharing:revokedBefore'));
});

When('乙嘗試接受已撤回的日本旅行邀請', async ({ world }) => {
  const { token } = world.sharing.invitations.get('原邀請')!;

  await callApi(
    world,
    'POST',
    '/api/invitations/accept',
    { token, operationId: randomUUID() },
    '乙',
  );
});

Then('已撤回邀請拒絕接受且未新增任何共享關係', async ({ world }) => {
  const trip = world.get<SeedTrip>('seed:trip:甲:日本旅行');
  status(world, 409);
  const denied = await body(world);
  expect(denied).toEqual({ code: expect.any(String), message: expect.any(String) });
  expect(denied.message).not.toContain(trip.id);
  expect(denied.message).not.toContain(trip.name);
  expect(await readInvitationScope(world)).toEqual(world.get('sharing:revokedBefore'));
});
