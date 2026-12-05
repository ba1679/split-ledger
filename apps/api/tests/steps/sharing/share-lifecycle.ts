import { randomUUID } from 'node:crypto';
import { body, status } from '../../support/backend.js';
import { expect, Given, Then, When } from '../../support/fixtures.js';
import { callApi, requireProductTable, seedIdentity } from '../../support/seed.js';
import { seedSharedLedgerRecords } from '../../support/sharing/accounting-fixture.js';
import {
  seedApprovedClaim,
  seedPendingInvitation,
  seedShare,
  seedUnlinkedClaim,
} from '../../support/sharing/share-fixture.js';
import { snapshotSplittingSources } from '../../support/splitting/expense-fixture.js';
import type { SourceSnapshot } from '../../support/splitting/types.js';
import { lifecycleCommands } from '../../support/trip-management/commands.js';
import type { LedgerWorld } from '../../support/world.js';

async function arrangeSharedHistory(world: LedgerWorld, claimState: 'approved' | 'pending') {
  const ledger = await seedSharedLedgerRecords(world, '日本旅行', '4', '#6d8fac', '1000');
  const { trip, ownerMemberId, companionId } = ledger;
  const invitee = await seedIdentity(world, '乙');
  const { invitation, shareId } = await seedShare(world, trip, invitee);
  const claimId =
    claimState === 'approved'
      ? await seedApprovedClaim(world, trip, shareId, companionId)
      : await seedUnlinkedClaim(world, trip, shareId, companionId, 'pending');

  const ticketId = randomUUID();
  const operationId = randomUUID();
  world.response = await world.api.post(`/api/trips/${trip.id}/expenses`, {
    headers: {
      cookie: invitee.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': operationId,
    },
    data: {
      id: ticketId,
      item: '原車票',
      amount: '600',
      currencyCode: 'JPY',
      spentOn: '2027-03-13',
      payerMemberId: ownerMemberId,
      shareMemberIds: [ownerMemberId, companionId],
    },
  });
  status(world, 201);
  const source = await snapshotSplittingSources(world, trip.id);
  const ticket = source.expenses.find(({ id }) => id === ticketId);
  expect(ticket).toMatchObject({ creator_account_id: invitee.id, payer_member_id: ownerMemberId });
  expect(source.shares.filter(({ expense_id }) => expense_id === ticketId)).toHaveLength(2);

  return {
    ...ledger,
    source,
    invitation,
    shareId,
    claimId,
    claimState,
    ticketId,
    ticketRevision: String(ticket!.revision),
  };
}

type SharedHistory = Awaited<ReturnType<typeof arrangeSharedHistory>>;

Given(
  '乙在日本旅行有有效共享、原車票與「{word}」的認領紀錄',
  async ({ world }, claimState: string) => {
    expect(['已連結', '尚待處理']).toContain(claimState);
    const history: SharedHistory = await arrangeSharedHistory(
      world,
      claimState === '已連結' ? 'approved' : 'pending',
    );
    world.set('sharing-lifecycle:history', history);
  },
);

When('日本旅行以{string}結束乙的共享', async ({ world }, method: string) => {
  const { trip, shareId } = world.get<SharedHistory>('sharing-lifecycle:history');
  const root = `/api/trips/${trip.id}`;
  const operationId = randomUUID();
  expect(['甲移除', '乙退出']).toContain(method);
  if (method === '甲移除') {
    world.response = await world.api.delete(`${root}/shares/${shareId}`, {
      headers: {
        cookie: world.users.get('甲')!.cookie,
        origin: world.get<string>('webOrigin'),
        'X-Operation-Id': operationId,
      },
    });
  } else {
    await callApi(world, 'POST', `${root}/leave`, { operationId }, '乙');
  }
});

Then('共享已結束、連結已清除且歷史來源原封保存', async ({ world }) => {
  const { trip, shareId, claimId, claimState, companionId, source } = world.get<SharedHistory>(
    'sharing-lifecycle:history',
  );
  status(world, 204);
  expect(await world.response!.text()).toBe('');
  const { rows } = await world.db.query(
    `SELECT s.ended_at, s.linked_member_id, c.state, c.member_id
     FROM trip_shares s JOIN trip_member_claims c ON c.share_id=s.id
     WHERE s.trip_id=$1 AND s.id=$2 AND c.id=$3`,
    [trip.id, shareId, claimId],
  );
  expect(rows).toEqual([
    {
      ended_at: expect.any(Date),
      linked_member_id: null,
      member_id: companionId,
      state: claimState === 'pending' ? 'cancelled' : 'approved',
    },
  ]);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(source);
});

Given('乙已結束日本旅行的共享且保有原邀請和車票的識別', async ({ world }) => {
  const history = await arrangeSharedHistory(world, 'approved');
  const { trip, shareId, ticketId, ticketRevision } = history;
  const prepared = { ticketId, ticketRevision, operationId: randomUUID(), item: '撤權前草稿車票' };
  const { rowCount } = await world.db.query(
    `UPDATE trip_shares SET ended_at=now(), linked_member_id=NULL
     WHERE id=$1 AND trip_id=$2 AND ended_at IS NULL`,
    [shareId, trip.id],
  );
  expect(rowCount).toBe(1);
  world.set('sharing-lifecycle:history', history);
  world.set('sharing-lifecycle:prepared-update', prepared);
  world.set('sharing-lifecycle:ended-before', await snapshotSharing(world, trip.id));
});

When('乙送出撤權前準備的車票更新', async ({ world }) => {
  const { trip } = world.get<SharedHistory>('sharing-lifecycle:history');
  const update = world.get<{
    ticketId: string;
    ticketRevision: string;
    operationId: string;
    item: string;
  }>('sharing-lifecycle:prepared-update');
  world.response = await world.api.patch(`/api/trips/${trip.id}/expenses/${update.ticketId}`, {
    headers: {
      cookie: world.users.get('乙')!.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': update.operationId,
      'X-Expected-Expense-Revision': update.ticketRevision,
    },
    data: { item: update.item },
  });
});

Then('舊畫面寫入回覆找不到且車票與分攤維持', async ({ world }) => {
  const { trip, ticketId, source } = world.get<SharedHistory>('sharing-lifecycle:history');
  status(world, 404);
  const denied = await body<{ code: string; message: string }>(world);
  expect(denied).toEqual({ code: 'NOT_FOUND', message: expect.any(String) });
  expect(denied.message).not.toContain(ticketId);
  expect(denied.message).not.toContain('原車票');
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(source);
  expect(await snapshotSharing(world, trip.id)).toEqual(
    world.get('sharing-lifecycle:ended-before'),
  );
});

When('乙用新操作識別接受已結束共享的舊邀請', async ({ world }) => {
  const { invitation } = world.get<SharedHistory>('sharing-lifecycle:history');
  await callApi(
    world,
    'POST',
    '/api/invitations/accept',
    {
      token: invitation.token,
      operationId: randomUUID(),
    },
    '乙',
  );
});

Then('原邀請無法啟用新的共享', async ({ world }) => {
  const { trip, shareId, ticketId, invitation } = world.get<SharedHistory>(
    'sharing-lifecycle:history',
  );
  status(world, 409);
  const denied = await body<{ code: string; message: string }>(world);
  expect(denied).toEqual({ code: expect.any(String), message: expect.any(String) });
  for (const value of [trip.id, trip.name, ticketId, invitation.token]) {
    expect(denied.message).not.toContain(value);
  }
  const { rows } = await world.db.query(
    'SELECT id, invitation_id, ended_at, linked_member_id FROM trip_shares WHERE trip_id=$1 AND account_id=$2',
    [trip.id, world.users.get('乙')!.id],
  );
  expect(rows).toEqual([
    {
      id: shareId,
      invitation_id: invitation.id,
      ended_at: expect.any(Date),
      linked_member_id: null,
    },
  ]);
  expect(await snapshotSharing(world, trip.id)).toEqual(
    world.get('sharing-lifecycle:ended-before'),
  );
});

Given('甲另行核發一份仍待接受的新邀請給乙', async ({ world }) => {
  const { trip, invitation } = world.get<SharedHistory>('sharing-lifecycle:history');
  const next = await seedPendingInvitation(world, trip, world.users.get('乙')!);
  expect(next.id).not.toBe(invitation.id);
  expect(next.token).not.toBe(invitation.token);
  world.sharing.invitations.set('乙的新邀請', next);
});

When('乙接受日本旅行新核發的邀請', async ({ world }) => {
  const invitation = world.sharing.invitations.get('乙的新邀請')!;
  await callApi(
    world,
    'POST',
    '/api/invitations/accept',
    {
      token: invitation.token,
      operationId: randomUUID(),
    },
    '乙',
  );
});

Then('僅新共享關係有效且可重新認領原同行者', async ({ world }) => {
  const { trip, shareId, claimId, companionId, source } = world.get<SharedHistory>(
    'sharing-lifecycle:history',
  );
  const invitation = world.sharing.invitations.get('乙的新邀請')!;
  const invitee = world.users.get('乙')!;
  status(world, 201);
  const share = await body<{ id: string }>(world);
  expect(share).toMatchObject({
    id: expect.any(String),
    tripId: trip.id,
    accountId: invitee.id,
    linkedMemberId: null,
  });
  expect(share.id).not.toBe(shareId);
  const { rows } = await world.db.query(
    'SELECT id, ended_at, invitation_id, linked_member_id FROM trip_shares WHERE trip_id=$1 AND account_id=$2',
    [trip.id, invitee.id],
  );
  expect(rows).toHaveLength(2);
  expect(rows).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: shareId, ended_at: expect.any(Date), linked_member_id: null }),
      { id: share.id, ended_at: null, invitation_id: invitation.id, linked_member_id: null },
    ]),
  );
  const { rows: claims } = await world.db.query(
    'SELECT id, share_id, state FROM trip_member_claims WHERE share_id IN ($1,$2)',
    [shareId, share.id],
  );
  expect(claims).toEqual([{ id: claimId, share_id: shareId, state: 'approved' }]);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(source);

  await callApi(world, 'GET', `/api/trips/${trip.id}/claimable-members`, undefined, '乙');
  status(world, 200);
  expect(await body(world)).toEqual({ items: [{ id: companionId, name: '小美' }] });
});

async function snapshotSharing(world: LedgerWorld, tripId: string) {
  const snapshot: Record<string, Record<string, unknown>[]> = {};
  for (const table of [
    'trip_invitations',
    'trip_shares',
    'trip_member_claims',
    'shared_operation_receipts',
  ]) {
    await requireProductTable(world, table);
    const { rows } = await world.db.query(
      `SELECT * FROM ${table} WHERE trip_id=$1 ORDER BY to_jsonb(${table})::text`,
      [tripId],
    );
    snapshot[table] = rows;
  }

  return snapshot;
}

async function arrangeLifecycleParticipants(world: LedgerWorld) {
  const history = await arrangeSharedHistory(world, 'approved');
  const { trip } = history;
  const left = await seedIdentity(world, '丙');
  const guest = await seedIdentity(world, '丁');
  const { shareId: endedShareId } = await seedShare(world, trip, left, 'ended');
  const invitation = await seedPendingInvitation(world, trip, guest);
  world.sharing.invitations.set('丁的原邀請', invitation);
  const claimCandidateId = randomUUID();
  await callApi(world, 'POST', `/api/trips/${trip.id}/members`, {
    id: claimCandidateId,
    name: '另一位啟用同行者',
  });
  status(world, 201);
  world.set('sharing-lifecycle:claim-candidate', claimCandidateId);
  world.set('sharing-lifecycle:ended-share', endedShareId);
  world.set('sharing-lifecycle:history', history);
  world.set('sharing-lifecycle:sharing-before', await snapshotSharing(world, trip.id));
}

Given('日本旅行有有效成員乙、已退出的丙與待接受邀請的丁', async ({ world }) => {
  await arrangeLifecycleParticipants(world);
});

async function applyLifecycleCommand(world: LedgerWorld, command: keyof typeof lifecycleCommands) {
  const { trip } = world.get<SharedHistory>('sharing-lifecycle:history');
  const before = await snapshotSplittingSources(world, trip.id);
  const operationId = randomUUID();
  world.set('sharing-lifecycle:before-command', before);
  world.set('sharing-lifecycle:operation-id', operationId);
  await callApi(world, 'POST', `/api/trips/${trip.id}/${lifecycleCommands[command].path}`, {
    operationId,
    expectedLifecycleRevision: String(before.trips[0]!.lifecycle_revision),
  });
}

When('甲將有共享的日本旅行移入垃圾桶', async ({ world }) => {
  await applyLifecycleCommand(world, '移至垃圾桶');
});

async function expectLifecyclePreserved(world: LedgerWorld, trashed: boolean) {
  const { trip } = world.get<SharedHistory>('sharing-lifecycle:history');
  const before = world.get<SourceSnapshot>('sharing-lifecycle:before-command');
  const after = await snapshotSplittingSources(world, trip.id);
  const revision = (BigInt(String(before.trips[0]!.lifecycle_revision)) + 1n).toString();
  expect(after).toEqual({
    ...before,
    trips: [
      {
        ...before.trips[0],
        updated_at: expect.any(Date),
        lifecycle_revision: revision,
        deleted_at: trashed ? expect.any(Date) : null,
      },
    ],
  });
  expect(await snapshotSharing(world, trip.id)).toEqual(
    world.get('sharing-lifecycle:sharing-before'),
  );
}

Then('旅行進垃圾桶且共享來源保留', async ({ world }) => {
  status(world, 200);
  expect(await body(world)).toMatchObject({
    result: {
      operationId: world.get('sharing-lifecycle:operation-id'),
      kind: 'move_to_trash',
      state: 'trash',
    },
  });
  await expectLifecyclePreserved(world, true);
});

async function arrangeTrashedTrip(world: LedgerWorld) {
  const { trip } = world.get<SharedHistory>('sharing-lifecycle:history');
  const { rowCount } = await world.db.query(
    `UPDATE trips SET deleted_at=now(), lifecycle_revision=lifecycle_revision+1
     WHERE id=$1 AND deleted_at IS NULL`,
    [trip.id],
  );
  expect(rowCount).toBe(1);
  const source = await snapshotSplittingSources(world, trip.id);
  expect(source.trips[0]?.deleted_at).toEqual(expect.any(Date));
  world.set('sharing-lifecycle:trashed-before', source);
}

Given('甲的日本旅行已在垃圾桶', async ({ world }) => {
  await arrangeTrashedTrip(world);
});

When('垃圾桶期間送出{string}', async ({ world }, request: string) => {
  const { trip, ownerMemberId, companionId } = world.get<SharedHistory>(
    'sharing-lifecycle:history',
  );
  const operationId = randomUUID();
  switch (request) {
    case '丁接受':
      await callApi(
        world,
        'POST',
        '/api/invitations/accept',
        {
          token: world.sharing.invitations.get('丁的原邀請')!.token,
          operationId,
        },
        '丁',
      );
      break;
    case '乙記帳':
      world.response = await world.api.post(`/api/trips/${trip.id}/expenses`, {
        headers: {
          cookie: world.users.get('乙')!.cookie,
          origin: world.get<string>('webOrigin'),
          'X-Operation-Id': operationId,
        },
        data: {
          id: randomUUID(),
          item: '垃圾桶期間車票',
          amount: '600',
          currencyCode: 'JPY',
          spentOn: '2027-03-13',
          payerMemberId: ownerMemberId,
          shareMemberIds: [ownerMemberId, companionId],
        },
      });
      break;
    case '乙認領':
      await callApi(
        world,
        'POST',
        `/api/trips/${trip.id}/claims`,
        {
          id: randomUUID(),
          memberId: world.get<string>('sharing-lifecycle:claim-candidate'),
          operationId,
        },
        '乙',
      );
      break;
    default:
      throw new Error(`Unknown request in trashed trip: ${request}`);
  }
});

Then('垃圾桶中的{string}被拒且沒有部分寫入', async ({ world }, request: string) => {
  const { trip, ticketId } = world.get<SharedHistory>('sharing-lifecycle:history');
  expect(['丁接受', '乙記帳', '乙認領']).toContain(request);
  status(world, request === '丁接受' ? 409 : 404);
  const denied = await body<{ code: string; message: string }>(world);
  expect(denied).toEqual({
    code: request === '丁接受' ? expect.any(String) : 'NOT_FOUND',
    message: expect.any(String),
  });
  for (const value of [trip.id, trip.name, ticketId, '原車票'])
    expect(denied.message).not.toContain(value);
  expect(await snapshotSharing(world, trip.id)).toEqual(
    world.get('sharing-lifecycle:sharing-before'),
  );
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(
    world.get('sharing-lifecycle:trashed-before'),
  );
});

When('甲復原有共享的日本旅行', async ({ world }) => {
  await applyLifecycleCommand(world, '復原');
});

Then('旅行重新啟用且已退出者維持退出', async ({ world }) => {
  status(world, 200);
  expect(await body(world)).toMatchObject({
    result: {
      operationId: world.get('sharing-lifecycle:operation-id'),
      kind: 'restore',
      state: 'active',
    },
  });
  await expectLifecyclePreserved(world, false);
});

Given('日本旅行已復原且丁未接受原邀請', async ({ world }) => {
  const { trip } = world.get<SharedHistory>('sharing-lifecycle:history');
  await arrangeTrashedTrip(world);
  await applyLifecycleCommand(world, '復原');
  status(world, 200);
  await expectLifecyclePreserved(world, false);
  const invitation = world.sharing.invitations.get('丁的原邀請')!;
  const { rows } = await world.db.query(
    'SELECT accepted_at, revoked_at FROM trip_invitations WHERE id=$1 AND trip_id=$2',
    [invitation.id, trip.id],
  );
  expect(rows).toEqual([{ accepted_at: null, revoked_at: null }]);
});

When('丁預覽復原旅行的原邀請', async ({ world }) => {
  const invitation = world.sharing.invitations.get('丁的原邀請')!;
  await callApi(world, 'POST', '/api/invitations/preview', { token: invitation.token }, '丁');
});

Then('丁取得同一趟旅行的待接受預覽', async ({ world }) => {
  const { trip } = world.get<SharedHistory>('sharing-lifecycle:history');
  status(world, 200);
  expect(world.response!.headers()['cache-control']).toContain('no-store');
  expect(await body(world)).toEqual({ tripId: trip.id, tripName: trip.name, state: 'pending' });
  expect(await snapshotSharing(world, trip.id)).toEqual(
    world.get('sharing-lifecycle:sharing-before'),
  );
});

When('甲永久刪除有共享的日本旅行', async ({ world }) => {
  await applyLifecycleCommand(world, '永久刪除');
});

async function expectPurgedSharedTrip(world: LedgerWorld) {
  const { trip } = world.get<SharedHistory>('sharing-lifecycle:history');
  status(world, 200);
  expect(await body(world)).toMatchObject({
    result: {
      operationId: world.get('sharing-lifecycle:operation-id'),
      kind: 'purge',
      state: 'purged',
    },
  });
  expect(await snapshotSplittingSources(world, trip.id)).toEqual({
    trips: [],
    members: [],
    expenses: [],
    shares: [],
    repayments: [],
    settlements: [],
    adjustments: [],
  });
  const before = world.get<Record<string, unknown[]>>('sharing-lifecycle:sharing-before');
  expect(await snapshotSharing(world, trip.id)).toEqual({
    trip_invitations: [],
    trip_shares: [],
    trip_member_claims: [],
    shared_operation_receipts: before.shared_operation_receipts,
  });
  const { rows } = await world.db.query('SELECT trip_id FROM trip_thumbnails WHERE trip_id=$1', [
    trip.id,
  ]);
  expect(rows).toEqual([]);
}

Then('旅行、邀請及共享關係皆自帳務來源移除', async ({ world }) => {
  await expectPurgedSharedTrip(world);
});

Given('日本旅行已永久刪除而丁仍持有原邀請 token', async ({ world }) => {
  await arrangeLifecycleParticipants(world);
  await arrangeTrashedTrip(world);
  await applyLifecycleCommand(world, '永久刪除');
  await expectPurgedSharedTrip(world);
  expect(world.sharing.invitations.get('丁的原邀請')?.token).toBeTruthy();
});

When('丁嘗試接受永久刪除旅行的原邀請', async ({ world }) => {
  const invitation = world.sharing.invitations.get('丁的原邀請')!;
  await callApi(
    world,
    'POST',
    '/api/invitations/accept',
    {
      token: invitation.token,
      operationId: randomUUID(),
    },
    '丁',
  );
});

Then('原邀請回覆找不到且不建立共享關係', async ({ world }) => {
  const { trip, ticketId } = world.get<SharedHistory>('sharing-lifecycle:history');
  const invitation = world.sharing.invitations.get('丁的原邀請')!;
  status(world, 404);
  const denied = await body<{ code: string; message: string }>(world);
  expect(denied).toEqual({ code: 'NOT_FOUND', message: expect.any(String) });
  for (const value of [trip.id, trip.name, ticketId, invitation.token]) {
    expect(denied.message).not.toContain(value);
  }
  const before = world.get<Record<string, unknown[]>>('sharing-lifecycle:sharing-before');
  expect(await snapshotSharing(world, trip.id)).toEqual({
    trip_invitations: [],
    trip_shares: [],
    trip_member_claims: [],
    shared_operation_receipts: before.shared_operation_receipts,
  });
});
