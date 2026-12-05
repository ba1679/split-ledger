import { randomUUID } from 'node:crypto';
import type { ExactAmount } from '@split-ledger/shared';
import { body, status } from '../../support/backend.js';
import { expect, Given, Then, When } from '../../support/fixtures.js';
import {
  callApi,
  seedCategory,
  seedIdentity,
  seedTrip,
  type SeedTrip,
} from '../../support/seed.js';
import { seedApprovedClaim, seedShare } from '../../support/sharing/share-fixture.js';
import {
  independentSplittingOracle,
  snapshotSplittingSources,
} from '../../support/splitting/expense-fixture.js';
import { requireProductColumns } from '../../support/splitting/schema.js';
import type { SourceSnapshot } from '../../support/splitting/types.js';
import type { LedgerWorld } from '../../support/world.js';

interface CollaborationFixture {
  trip: SeedTrip;
  ownerMemberId: string;
  companionId: string;
  inviteeShareId: string;
}

interface ExpenseCreateCommand {
  data: ReturnType<typeof ticketRequest> & { payerMemberId?: string; shareMemberIds?: string[] };
  operationId: string;
}

Given('甲擁有日本旅行，乙與丙是有效共享成員，小美仍可認領', async ({ world }) => {
  const trip = await seedTrip(world, '日本旅行');
  const owner = world.users.get('甲')!;
  const invitee = await seedIdentity(world, '乙');
  const other = await seedIdentity(world, '丙');
  expect(new Set([owner.id, invitee.id, other.id]).size).toBe(3);
  expect(new Set([owner.cookie, invitee.cookie, other.cookie]).size).toBe(3);

  const companionId = randomUUID();
  await callApi(world, 'POST', `/api/trips/${trip.id}/members`, { id: companionId, name: '小美' });
  status(world, 201);
  const { rows: members } = await world.db.query<{ id: string; role: string }>(
    'SELECT id, role FROM trip_members WHERE trip_id=$1 AND is_active ORDER BY role',
    [trip.id],
  );
  const ownerMemberId = members.find(({ role }) => role === 'owner')?.id;
  expect(ownerMemberId).toBeDefined();
  expect(members).toEqual(
    expect.arrayContaining([
      { id: companionId, role: 'companion' },
      { id: ownerMemberId, role: 'owner' },
    ]),
  );
  expect(members).toHaveLength(2);

  const { shareId: inviteeShareId } = await seedShare(world, trip, invitee);
  const { shareId: otherShareId } = await seedShare(world, trip, other);
  const { rows: shares } = await world.db.query(
    `SELECT id, account_id, linked_member_id FROM trip_shares
     WHERE trip_id=$1 AND ended_at IS NULL`,
    [trip.id],
  );
  expect(shares).toEqual(
    expect.arrayContaining([
      { id: inviteeShareId, account_id: invitee.id, linked_member_id: null },
      { id: otherShareId, account_id: other.id, linked_member_id: null },
    ]),
  );
  expect(shares).toHaveLength(2);
  const ledger: CollaborationFixture = {
    trip,
    ownerMemberId: ownerMemberId!,
    companionId,
    inviteeShareId,
  };
  world.set('collaboration:ledger', ledger);
  world.set('collaboration:before', await snapshotSplittingSources(world, trip.id));
});

function ticketRequest() {
  return {
    id: randomUUID(),
    item: '車票',
    amount: '600',
    currencyCode: 'JPY',
    spentOn: '2027-03-10',
  };
}

async function postExpense(
  world: LedgerWorld,
  trip: SeedTrip,
  data: ExpenseCreateCommand['data'],
  actor = '乙',
  operationId: string = randomUUID(),
) {
  world.set('collaboration:request', { data, operationId });
  world.response = await world.api.post(`/api/trips/${trip.id}/expenses`, {
    data,
    headers: {
      cookie: world.users.get(actor)!.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': operationId,
    },
  });
}

When('乙新增甲代付並由甲與小美平分的未分類車票', async ({ world }) => {
  const { trip, ownerMemberId, companionId } =
    world.get<CollaborationFixture>('collaboration:ledger');
  await postExpense(world, trip, {
    ...ticketRequest(),
    payerMemberId: ownerMemberId,
    shareMemberIds: [ownerMemberId, companionId],
  });
});

When('乙新增車票時省略付款及分攤者', async ({ world }) => {
  const { trip } = world.get<CollaborationFixture>('collaboration:ledger');
  await postExpense(world, trip, ticketRequest());
});

Then('省略共同支出必要欄位遭拒且沒有新增帳務', async ({ world }) => {
  const { trip } = world.get<CollaborationFixture>('collaboration:ledger');
  status(world, 400);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('collaboration:before'));
});

Then('車票保存為乙建立且兩人各分攤 JPY 300', async ({ world }) => {
  const { trip, ownerMemberId, companionId } =
    world.get<CollaborationFixture>('collaboration:ledger');
  const {
    data: { id },
  } = world.get<{ data: { id: string } }>('collaboration:request');
  const before =
    world.get<Awaited<ReturnType<typeof snapshotSplittingSources>>>('collaboration:before');
  const creator = world.users.get('乙')!.id;
  const share = { numerator: '300', denominator: '1', minorUnit: 0 };
  status(world, 201);
  const result = await body(world);
  expect(result).toMatchObject({
    id,
    tripId: trip.id,
    creatorAccountId: creator,
    payerMemberId: ownerMemberId,
    category: null,
    item: '車票',
    amount: '600',
    currencyCode: 'JPY',
  });
  expect(result.shares).toHaveLength(2);
  expect(result.shares).toEqual(
    expect.arrayContaining(
      [ownerMemberId, companionId].map((memberId) => ({ memberId, amount: share })),
    ),
  );

  const after = await snapshotSplittingSources(world, trip.id);
  expect(after.expenses).toEqual([
    expect.objectContaining({
      id,
      creator_account_id: creator,
      payer_member_id: ownerMemberId,
      category_id: null,
      amount_minor: '600',
      currency_code: 'JPY',
    }),
  ]);
  expect(after.shares).toHaveLength(2);
  for (const memberId of [ownerMemberId, companionId]) {
    expect(independentSplittingOracle.share(after, id, memberId)).toEqual(share);
  }
  expect(BigInt(String(after.trips[0]!.accounting_revision))).toBe(
    BigInt(String(before.trips[0]!.accounting_revision)) + 1n,
  );
});

Given('乙在日本旅行建立了由甲代付的車票', async ({ world }) => {
  const { trip, ownerMemberId, companionId } =
    world.get<CollaborationFixture>('collaboration:ledger');
  await requireProductColumns(world, 'expenses', ['creator_account_id', 'revision']);
  const inviteeId = world.users.get('乙')!.id;
  const category = await seedCategory(world, '交通');
  const command = {
    ...ticketRequest(),
    payerMemberId: ownerMemberId,
    shareMemberIds: [ownerMemberId, companionId],
  };
  await postExpense(world, trip, command);
  status(world, 201);
  world.set(
    'collaboration:original-create',
    world.get<ExpenseCreateCommand>('collaboration:request'),
  );
  await world.response!.dispose();
  world.response = undefined;
  const ticketId = command.id;
  const mealId = randomUUID();
  const { rowCount } = await world.db.query(
    `WITH added AS (
       INSERT INTO expenses
         (id, owner_id, trip_id, creator_account_id, payer_member_id, category_id,
          item, amount_minor, currency_code, minor_unit, spent_on)
       VALUES ($2,$3,$4,$3,$5,NULL,'餐費',400,'JPY',0,'2027-03-10')
       RETURNING id, owner_id, trip_id
     ), categorized AS (
       UPDATE expenses SET category_id=$6 WHERE id=$1 AND trip_id=$4 RETURNING id
     ), split AS (
       INSERT INTO expense_shares (owner_id, trip_id, expense_id, member_id)
       SELECT owner_id, trip_id, id, member_id FROM added CROSS JOIN unnest($7::uuid[]) AS member_id
       RETURNING expense_id
     )
     UPDATE trips SET accounting_revision=accounting_revision+1
     WHERE id=$4 AND (SELECT count(*) FROM split)=2 AND (SELECT count(*) FROM categorized)=1`,
    [
      ticketId,
      mealId,
      trip.owner_id,
      trip.id,
      ownerMemberId,
      category.id,
      [ownerMemberId, companionId],
    ],
  );
  expect(rowCount).toBe(1);
  world.set('collaboration:ticket-id', ticketId);
  world.set('collaboration:meal-id', mealId);
  const source = await snapshotSplittingSources(world, trip.id);
  const ticket = source.expenses.find(({ id }) => id === ticketId);
  expect(ticket).toMatchObject({
    creator_account_id: inviteeId,
    category_id: category.id,
    revision: '0',
  });
  expect(source.expenses.find(({ id }) => id === mealId)).toMatchObject({
    creator_account_id: trip.owner_id,
  });
  world.set('collaboration:before', source);
});

async function originalTicketReceipt(world: LedgerWorld) {
  const { trip } = world.get<CollaborationFixture>('collaboration:ledger');
  const id = world.get<string>('collaboration:ticket-id');
  const command = world.get<ExpenseCreateCommand>('collaboration:original-create');
  await requireProductColumns(world, 'shared_operation_receipts', ['request_fingerprint']);
  const { rows } = await world.db.query<{ created_at: Date }>(
    `SELECT trip_id, kind, result_id, created_at, octet_length(request_fingerprint) AS fingerprint_size
     FROM shared_operation_receipts WHERE actor_account_id=$1 AND operation_id=$2`,
    [world.users.get('乙')!.id, command.operationId],
  );
  expect(rows).toEqual([
    {
      trip_id: trip.id,
      kind: 'create_expense',
      result_id: id,
      created_at: expect.any(Date),
      fingerprint_size: 32,
    },
  ]);
  const source = await snapshotSplittingSources(world, trip.id);
  expect(source.expenses.filter((expense) => expense.id === id)).toHaveLength(1);
  expect(source.shares.filter(({ expense_id }) => expense_id === id)).toHaveLength(2);
  world.set('collaboration:receipt', {
    operationId: command.operationId,
    kind: 'create_expense',
    resourceId: id,
    committedAt: rows[0]!.created_at.toISOString(),
  });
  world.set('collaboration:before', source);
}

Given('車票原始提交已保存收據，但乙客戶端未收到回應', async ({ world }) => {
  expect(world.response).toBeUndefined();
  await originalTicketReceipt(world);
});

Given('車票已有乙原請求與落地的操作收據', async ({ world }) => {
  await originalTicketReceipt(world);
});

When('乙用原操作 UUID 重送{string}', async ({ world }, content: string) => {
  const { trip } = world.get<CollaborationFixture>('collaboration:ledger');
  const { operationId, data } = world.get<ExpenseCreateCommand>('collaboration:original-create');
  expect(['相同內容', '不同內容']).toContain(content);
  const request = content === '相同內容' ? data : { ...data, item: '不同的車票項目' };
  await postExpense(world, trip, request, '乙', operationId);
});

Then('重送回覆{string}且維持單筆車票', async ({ world }, outcome: string) => {
  const { trip } = world.get<CollaborationFixture>('collaboration:ledger');
  const { data } = world.get<ExpenseCreateCommand>('collaboration:original-create');
  expect(['原最小收據', '操作衝突']).toContain(outcome);
  if (outcome === '原最小收據') {
    await expectOriginalReceipt(world);
  } else {
    status(world, 409);
    const denied = await body<{ code: string; message: string }>(world);
    expect(denied).toEqual({ code: 'OPERATION_ID_CONFLICT', message: expect.any(String) });
    expect(denied.message).not.toContain(data.id);
    expect(denied.message).not.toContain(data.item);
  }
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('collaboration:before'));

  await Promise.all(
    ['甲', '乙'].map(async (actor) => {
      const response = await world.api.get(`/api/trips/${trip.id}/expenses`, {
        headers: { cookie: world.users.get(actor)!.cookie },
      });
      try {
        expect(response.status()).toBe(200);
        const { items } = (await response.json()) as { items: { id: string; item: string }[] };
        expect(items.filter(({ id, item }) => id === data.id || item === data.item)).toEqual([
          expect.objectContaining({
            id: data.id,
            item: data.item,
            creatorAccountId: world.users.get('乙')!.id,
          }),
        ]);
      } finally {
        await response.dispose();
      }
    }),
  );
});

async function shareRows(world: LedgerWorld, tripId: string) {
  const { rows } = await world.db.query('SELECT * FROM trip_shares WHERE trip_id=$1 ORDER BY id', [
    tripId,
  ]);

  return rows;
}

Given('查證時乙的共享狀態為{string}', async ({ world }, access: string) => {
  const { trip, inviteeShareId } = world.get<CollaborationFixture>('collaboration:ledger');
  expect(['仍有共享', '已被撤權']).toContain(access);
  if (access === '已被撤權') {
    const ended = await world.db.query(
      'UPDATE trip_shares SET ended_at=now(), linked_member_id=NULL WHERE id=$1 AND ended_at IS NULL',
      [inviteeShareId],
    );
    expect(ended.rowCount).toBe(1);
  }
  const rows = await shareRows(world, trip.id);
  expect(rows.find(({ id }) => id === inviteeShareId)?.ended_at).toEqual(
    access === '仍有共享' ? null : expect.any(Date),
  );
  world.set('collaboration:shares-before', rows);
});

When('帳號{string}查證乙原操作', async ({ world }, actor: string) => {
  const { operationId } = world.get<ExpenseCreateCommand>('collaboration:original-create');
  expect(['乙', '丙']).toContain(actor);
  await callApi(world, 'GET', `/api/sharing-operations/${operationId}`, undefined, actor);
});

async function expectOriginalReceipt(world: LedgerWorld) {
  const expected = world.get<{
    operationId: string;
    committedAt: string;
    kind: string;
    resourceId: string;
  }>('collaboration:receipt');
  status(world, 200);
  const result = await body<{ committedAt: string }>(world);
  expect(result).toEqual({ ...expected, committedAt: expect.any(String) });
  expect(Date.parse(result.committedAt)).toBe(Date.parse(expected.committedAt));
}

Then('操作查證回覆{string}', async ({ world }, outcome: string) => {
  const { trip } = world.get<CollaborationFixture>('collaboration:ledger');
  expect(['最小收據', '找不到']).toContain(outcome);
  if (outcome === '最小收據') {
    await expectOriginalReceipt(world);
  } else {
    status(world, 404);
    expect(await body(world)).toEqual({ code: 'OPERATION_NOT_FOUND', message: expect.any(String) });
  }
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('collaboration:before'));
  expect(await shareRows(world, trip.id)).toEqual(world.get('collaboration:shares-before'));
});

Given('目前編修情境為{string}', async ({ world }, situation: string) => {
  const ledger = world.get<CollaborationFixture>('collaboration:ledger');
  const { trip, companionId, inviteeShareId } = ledger;
  switch (situation) {
    case '原車票':
      break;
    case '擁有者已改付款人': {
      const { rowCount } = await world.db.query(
        `WITH updated AS (
           UPDATE expenses SET payer_member_id=$3, revision=revision+1, updated_at=now()
           WHERE id=$1 AND trip_id=$2 RETURNING trip_id
         )
         UPDATE trips SET accounting_revision=accounting_revision+1
         WHERE id IN (SELECT trip_id FROM updated)`,
        [world.get('collaboration:ticket-id'), trip.id, companionId],
      );
      expect(rowCount).toBe(1);
      break;
    }
    case '重新加入': {
      await seedApprovedClaim(world, trip, inviteeShareId, companionId);
      const { rowCount } = await world.db.query(
        'UPDATE trip_shares SET ended_at=now(), linked_member_id=NULL WHERE id=$1 AND ended_at IS NULL',
        [inviteeShareId],
      );
      expect(rowCount).toBe(1);
      const { shareId } = await seedShare(world, trip, world.users.get('乙')!);
      await seedApprovedClaim(world, trip, shareId, companionId);
      world.set('collaboration:ledger', { ...ledger, inviteeShareId: shareId });
      break;
    }
    default:
      throw new Error(`Unknown expense edit fixture: ${situation}`);
  }
  const source = await snapshotSplittingSources(world, trip.id);
  expect(
    source.expenses.find(({ id }) => id === world.get('collaboration:ticket-id')),
  ).toMatchObject({
    creator_account_id: world.users.get('乙')!.id,
    payer_member_id: situation === '擁有者已改付款人' ? companionId : ledger.ownerMemberId,
    revision: situation === '擁有者已改付款人' ? '1' : '0',
  });
  world.set('collaboration:before', source);
});

function currentExpense(world: LedgerWorld, id: string) {
  const expense = world
    .get<SourceSnapshot>('collaboration:before')
    .expenses.find((row) => row.id === id);
  if (!expense) throw new Error(`Missing fixture expense: ${id}`);

  return expense;
}

async function changeExpense(
  world: LedgerWorld,
  actor: string,
  id: string,
  revision: string,
  method: 'PATCH' | 'DELETE',
  data?: Record<string, unknown>,
) {
  const { trip } = world.get<CollaborationFixture>('collaboration:ledger');
  world.response = await world.api.fetch(`/api/trips/${trip.id}/expenses/${id}`, {
    method,
    ...(data === undefined ? {} : { data }),
    headers: {
      cookie: world.users.get(actor)!.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': randomUUID(),
      'X-Expected-Expense-Revision': revision,
    },
  });
}

When('在日本旅行以{string}編修車票', async ({ world }, edit: string) => {
  const { companionId } = world.get<CollaborationFixture>('collaboration:ledger');
  const actions: Record<string, { actor: string; data: Record<string, unknown> }> = {
    甲換付款人: { actor: '甲', data: { payerMemberId: companionId } },
    乙更名: { actor: '乙', data: { item: '改札車票' } },
    乙清除分類: { actor: '乙', data: { categoryId: null } },
  };
  expect(Object.hasOwn(actions, edit)).toBe(true);
  const { actor, data } = actions[edit]!;
  const id = world.get<string>('collaboration:ticket-id');
  await changeExpense(world, actor, id, String(currentExpense(world, id).revision), 'PATCH', data);
});

Then('車票的保存結果符合{string}', async ({ world }, resultName: string) => {
  const { trip, companionId } = world.get<CollaborationFixture>('collaboration:ledger');
  const id = world.get<string>('collaboration:ticket-id');
  const before = world.get<SourceSnapshot>('collaboration:before');
  const ticket = currentExpense(world, id);
  const patches: Record<string, Record<string, unknown>> = {
    付款人是小美: { payer_member_id: companionId },
    項目更新: { item: '改札車票', payer_member_id: companionId },
    未分類: { category_id: null },
  };
  expect(Object.hasOwn(patches, resultName)).toBe(true);
  const expected = {
    id,
    item: ticket.item,
    category_id: ticket.category_id,
    payer_member_id: ticket.payer_member_id,
    creator_account_id: world.users.get('乙')!.id,
    revision: (BigInt(String(ticket.revision)) + 1n).toString(),
    ...patches[resultName],
  };
  status(world, 200);
  expect(await body(world)).toMatchObject({
    id,
    item: expected.item,
    creatorAccountId: expected.creator_account_id,
    payerMemberId: expected.payer_member_id,
    revision: expected.revision,
    category:
      expected.category_id === null ? null : expect.objectContaining({ id: expected.category_id }),
  });
  const after = await snapshotSplittingSources(world, trip.id);
  expect(after.expenses.find((expense) => expense.id === id)).toMatchObject(expected);
  expect(after.shares).toEqual(before.shares);
  expect(BigInt(String(after.trips[0]!.accounting_revision))).toBe(
    BigInt(String(before.trips[0]!.accounting_revision)) + 1n,
  );
});

Given('日本旅行已有小美的原還款和結清', async ({ world }) => {
  const { trip, ownerMemberId, companionId } =
    world.get<CollaborationFixture>('collaboration:ledger');
  const root = `/api/trips/${trip.id}`;
  await postExpense(
    world,
    trip,
    {
      ...ticketRequest(),
      item: '台幣門票',
      amount: '200',
      currencyCode: 'TWD',
      payerMemberId: ownerMemberId,
      shareMemberIds: [ownerMemberId, companionId],
    },
    '甲',
  );
  status(world, 201);
  const repaymentId = randomUUID();
  await callApi(world, 'POST', `${root}/repayments`, {
    id: repaymentId,
    payerMemberId: companionId,
    payeeMemberId: ownerMemberId,
    amount: '100',
    currencyCode: 'JPY',
    paidOn: '2027-03-11',
  });
  status(world, 201);

  await callApi(world, 'GET', `${root}/settlement`);
  status(world, 200);
  const { accountingRevision, arrangements } = await body<{
    accountingRevision: string;
    arrangements: { key: string; currencyCode: string; amount: ExactAmount }[];
  }>(world);
  const twd = arrangements.find(({ currencyCode }) => currencyCode === 'TWD');
  expect(twd?.amount).toEqual({ numerator: '10000', denominator: '1', minorUnit: 2 });

  const settlementId = randomUUID();
  const settlementRepaymentId = randomUUID();
  await callApi(world, 'POST', `${root}/settlements`, {
    id: settlementId,
    repaymentId: settlementRepaymentId,
    arrangementKey: twd!.key,
    accountingRevision,
    debtorMemberId: companionId,
    creditorMemberId: ownerMemberId,
    currencyCode: 'TWD',
    expectedAmount: twd!.amount,
    paidAmount: '100',
    paidOn: '2027-03-12',
  });
  status(world, 201);
  const source = await snapshotSplittingSources(world, trip.id);
  expect(source.repayments.map(({ id }) => id).sort()).toEqual(
    [repaymentId, settlementRepaymentId].sort(),
  );
  expect(source.settlements).toEqual([expect.objectContaining({ id: settlementId })]);
  expect(source.adjustments).toHaveLength(2);
  world.set('collaboration:before', source);
});

When('帳號{string}以目前版本刪除車票', async ({ world }, actor: string) => {
  expect(['甲', '乙', '丙']).toContain(actor);
  const id = world.get<string>('collaboration:ticket-id');
  await changeExpense(world, actor, id, String(currentExpense(world, id).revision), 'DELETE');
});

Then('車票及分攤移除且原還款與結清保留', async ({ world }) => {
  const { trip, ownerMemberId, companionId } =
    world.get<CollaborationFixture>('collaboration:ledger');
  const id = world.get<string>('collaboration:ticket-id');
  const before = world.get<SourceSnapshot>('collaboration:before');
  status(world, 204);
  expect(await world.response!.text()).toBe('');

  const after = await snapshotSplittingSources(world, trip.id);
  expect(after.expenses).toEqual(before.expenses.filter((expense) => expense.id !== id));
  expect(after.shares).toEqual(before.shares.filter(({ expense_id }) => expense_id !== id));
  expect(after.members).toEqual(before.members);
  expect(after.repayments).toEqual(before.repayments);
  expect(after.settlements).toEqual(before.settlements);
  expect(after.adjustments).toEqual(before.adjustments);
  expect(BigInt(String(after.trips[0]!.accounting_revision))).toBe(
    BigInt(String(before.trips[0]!.accounting_revision)) + 1n,
  );

  const remainingIds = before.expenses
    .filter((expense) => expense.id !== id)
    .map((expense) => expense.id)
    .sort();
  for (const actor of ['甲', '乙']) {
    await callApi(world, 'GET', `/api/trips/${trip.id}/expenses`, undefined, actor);
    status(world, 200);
    const { items } = await body<{ items: { id: string }[] }>(world);
    expect(items.map((expense) => expense.id).sort()).toEqual(remainingIds);
    await callApi(world, 'GET', `/api/trips/${trip.id}/settlement`, undefined, actor);
    status(world, 200);
    expect(await body(world)).toMatchObject({
      arrangements: [
        {
          currencyCode: 'JPY',
          debtorMemberId: companionId,
          creditorMemberId: ownerMemberId,
          amount: { numerator: '100', denominator: '1', minorUnit: 0 },
        },
      ],
    });
  }
});

Given('共享支出寫入的情境為{string}', async ({ world }, target: string) => {
  const { trip, inviteeShareId } = world.get<CollaborationFixture>('collaboration:ledger');
  const actor = target === '丙改乙車票' ? '丙' : '乙';
  const id = world.get<string>(
    actor === '丙' ? 'collaboration:ticket-id' : 'collaboration:meal-id',
  );
  if (target === '乙已被撤權') {
    const response = await world.api.delete(`/api/trips/${trip.id}/shares/${inviteeShareId}`, {
      headers: {
        cookie: world.users.get('甲')!.cookie,
        origin: world.get<string>('webOrigin'),
        'X-Operation-Id': randomUUID(),
      },
    });
    expect(response.status()).toBe(204);
  }

  world.set('collaboration:member-target', { actor, id });
  world.set('collaboration:before', await snapshotSplittingSources(world, trip.id));
});

When('共享成員提交{string}', async ({ world }, action: string) => {
  const { actor, id } = world.get<{ actor: string; id: string }>('collaboration:member-target');
  const revision = String(currentExpense(world, id).revision);
  expect(['修改', '刪除']).toContain(action);
  await changeExpense(
    world,
    actor,
    id,
    revision,
    action === '修改' ? 'PATCH' : 'DELETE',
    action === '修改' ? { item: '共享更新' } : undefined,
  );
});

Then('共享支出寫入結果為{string}', async ({ world }, result: string) => {
  const { trip } = world.get<CollaborationFixture>('collaboration:ledger');
  const { id } = world.get<{ id: string }>('collaboration:member-target');
  const before = world.get<SourceSnapshot>('collaboration:before');
  const prior = currentExpense(world, id);
  const after = await snapshotSplittingSources(world, trip.id);

  if (result === '找不到') {
    status(world, 404);
    expect(await body(world)).toEqual({ code: 'NOT_FOUND', message: expect.any(String) });
    expect(after).toEqual(before);

    return;
  }

  expect(after.expenses.filter((row) => row.id !== id)).toEqual(
    before.expenses.filter((row) => row.id !== id),
  );
  expect(after.repayments).toEqual(before.repayments);
  expect(after.settlements).toEqual(before.settlements);
  expect(BigInt(String(after.trips[0]!.accounting_revision))).toBe(
    BigInt(String(before.trips[0]!.accounting_revision)) + 1n,
  );
  if (result === '修改成功') {
    status(world, 200);
    expect(await body(world)).toMatchObject({ id, creatorAccountId: prior.creator_account_id });
    expect(after.expenses.find((row) => row.id === id)).toMatchObject({
      creator_account_id: prior.creator_account_id,
      item: '共享更新',
      revision: String(BigInt(String(prior.revision)) + 1n),
    });
    expect(after.shares).toEqual(before.shares);
  } else {
    expect(result).toBe('刪除成功');
    status(world, 204);
    expect(after.expenses.some((row) => row.id === id)).toBe(false);
    expect(after.shares).toEqual(before.shares.filter((row) => row.expense_id !== id));
  }
});

Given('甲已將乙的車票金額更新到 JPY 800', async ({ world }) => {
  const { trip, ownerMemberId, companionId } =
    world.get<CollaborationFixture>('collaboration:ledger');
  const id = world.get<string>('collaboration:ticket-id');
  const oldRevision = String(currentExpense(world, id).revision);
  const { rows } = await world.db.query(
    `WITH updated AS (
       UPDATE expenses SET amount_minor=800, revision=revision+1, updated_at=now()
       WHERE id=$1 AND trip_id=$2 AND revision=$3 RETURNING trip_id
     )
     UPDATE trips SET accounting_revision=accounting_revision+1
     WHERE id IN (SELECT trip_id FROM updated) RETURNING id`,
    [id, trip.id, oldRevision],
  );
  expect(rows).toEqual([{ id: trip.id }]);
  const source = await snapshotSplittingSources(world, trip.id);
  const newRevision = (BigInt(oldRevision) + 1n).toString();
  expect(source.expenses.find((expense) => expense.id === id)).toMatchObject({
    creator_account_id: world.users.get('乙')!.id,
    amount_minor: '800',
    revision: newRevision,
  });
  for (const memberId of [ownerMemberId, companionId]) {
    expect(independentSplittingOracle.share(source, id, memberId)).toEqual({
      numerator: '400',
      denominator: '1',
      minorUnit: 0,
    });
  }
  world.set('collaboration:old-revision', oldRevision);
  world.set('collaboration:before', source);
});

When('乙使用{string}車票版本送出{string}', async ({ world }, view: string, action: string) => {
  const id = world.get<string>('collaboration:ticket-id');
  expect(['舊畫面', '重新讀取']).toContain(view);
  expect(['修改', '刪除']).toContain(action);
  const revision =
    view === '舊畫面'
      ? world.get<string>('collaboration:old-revision')
      : String(currentExpense(world, id).revision);
  await changeExpense(
    world,
    '乙',
    id,
    revision,
    action === '修改' ? 'PATCH' : 'DELETE',
    action === '修改' ? { item: '重新命名的車票' } : undefined,
  );
});

Then('支出版本檢查結果為{string}', async ({ world }, outcome: string) => {
  const { trip } = world.get<CollaborationFixture>('collaboration:ledger');
  const id = world.get<string>('collaboration:ticket-id');
  const before = world.get<SourceSnapshot>('collaboration:before');
  expect(['衝突', '成功']).toContain(outcome);

  if (outcome === '衝突') {
    status(world, 409);
    expect(await body(world)).toMatchObject({ code: 'EXPENSE_REVISION_CONFLICT' });
    expect(await snapshotSplittingSources(world, trip.id)).toEqual(before);

    return;
  }

  const revision = (BigInt(String(currentExpense(world, id).revision)) + 1n).toString();
  const creatorAccountId = world.users.get('乙')!.id;
  status(world, 200);
  const result = await body(world);
  expect(result).toMatchObject({
    id,
    item: '重新命名的車票',
    amount: '800',
    creatorAccountId,
    revision,
  });
  const after = await snapshotSplittingSources(world, trip.id);
  expect(after.expenses.find((expense) => expense.id === id)).toMatchObject({
    item: '重新命名的車票',
    amount_minor: '800',
    creator_account_id: creatorAccountId,
    revision,
  });
  expect(after.shares).toEqual(before.shares);
  expect(BigInt(String(after.trips[0]!.accounting_revision))).toBe(
    BigInt(String(before.trips[0]!.accounting_revision)) + 1n,
  );

  await callApi(world, 'GET', `/api/trips/${trip.id}/expenses/${id}`);
  status(world, 200);
  expect(await body(world)).toEqual(result);
});
