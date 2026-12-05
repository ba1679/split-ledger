import { randomUUID } from 'node:crypto';
import { Given, When, Then, expect } from '../../support/fixtures.js';
import { body, status } from '../../support/backend.js';
import { callApi, seedTrip, seedCategory, seedExpense, seedIdentity } from '../../support/seed.js';
import { seedShare } from '../../support/sharing/share-fixture.js';
import { snapshotSplittingSources } from '../../support/splitting/expense-fixture.js';
import type { LedgerWorld } from '../../support/world.js';

async function authority(world: LedgerWorld) {
  const trip = await seedTrip(world, '日本旅行');
  const transport = await seedCategory(world, '交通');
  const food = await seedCategory(world, '餐飲');
  const owner = await seedIdentity(world);
  const collaborator = await seedIdentity(world, '乙');
  const { rows } = await world.db.query<{ id: string }>(
    "SELECT id FROM trip_members WHERE trip_id=$1 AND role='owner'",
    [trip.id],
  );
  expect(rows).toHaveLength(1);

  return {
    trip,
    owner,
    collaborator,
    ownerMemberId: rows[0]!.id,
    categories: { 交通: transport.id, 餐飲: food.id },
  };
}

type Authority = Awaited<ReturnType<typeof authority>>;

async function snapshot(world: LedgerWorld, tripId: string) {
  return {
    sources: await snapshotSplittingSources(world, tripId),
    other: await snapshotSplittingSources(world, world.get<string>('share-category:other-trip')),
    receipts: (
      await world.db.query(
        'SELECT * FROM shared_operation_receipts WHERE trip_id=$1 ORDER BY actor_account_id,operation_id',
        [tripId],
      )
    ).rows,
  };
}

Given('乙可存取日本旅行且交通已分類但餐飲只在台南旅行有支出', async ({ world }) => {
  const ledger = await authority(world);
  const transportExpense = await seedExpense(world, {
    tripName: '日本旅行',
    item: '甲原有車票',
    categoryName: '交通',
    amount: '100',
    currencyCode: 'JPY',
  });
  const other = await seedExpense(world, {
    tripName: '台南旅行',
    item: '甲原有午餐',
    categoryName: '餐飲',
    amount: '100',
    currencyCode: 'TWD',
  });
  const { shareId } = await seedShare(world, ledger.trip, ledger.collaborator);
  world.set('share-category:authority', ledger);
  world.set('share-category:other-trip', other.trip_id);
  world.set('share-category:share', shareId);
  world.set('share-category:transport-expense', transportExpense.id);
});

Given('甲已結束乙的日本旅行共享', async ({ world }) => {
  const { owner, trip } = world.get<Authority>('share-category:authority');
  const shareId = world.get<string>('share-category:share');
  world.response = await world.api.delete(`/api/trips/${trip.id}/shares/${shareId}`, {
    headers: {
      cookie: owner.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': randomUUID(),
    },
  });
  status(world, 204);
});

When('乙讀取日本旅行的支出分類選項', async ({ world }) => {
  const { trip } = world.get<Authority>('share-category:authority');
  world.set('share-category:before', await snapshot(world, trip.id));
  await callApi(world, 'GET', `/api/trips/${trip.id}/expense-category-options`, undefined, '乙');
});

Then('只回傳目前交通分類識別與名稱', async ({ world }) => {
  const { trip, categories } = world.get<Authority>('share-category:authority');
  status(world, 200);
  expect(await body(world)).toEqual({ items: [{ id: categories.交通, name: '交通' }] });
  expect(await snapshot(world, trip.id)).toEqual(world.get('share-category:before'));
});

Then('日本旅行分類選項回傳通用的找不到', async ({ world }) => {
  const { trip } = world.get<Authority>('share-category:authority');
  status(world, 404);
  expect(await body(world)).toEqual({ code: 'NOT_FOUND', message: '找不到這筆資料。' });
  expect(await snapshot(world, trip.id)).toEqual(world.get('share-category:before'));
});

async function add(world: LedgerWorld, category: '交通' | '餐飲' | null) {
  const { trip, collaborator, categories, ownerMemberId } = world.get<Authority>(
    'share-category:authority',
  );
  const id = randomUUID();
  const operationId = randomUUID();
  world.set('share-category:operation', operationId);
  world.set('share-category:item', id);
  world.set('share-category:before', await snapshot(world, trip.id));
  world.response = await world.api.post(`/api/trips/${trip.id}/expenses`, {
    headers: {
      cookie: collaborator.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': operationId,
    },
    data: {
      id,
      item: '乙的發票',
      spentOn: '2027-03-10',
      currencyCode: 'JPY',
      amount: '300',
      categoryId: category === null ? null : categories[category],
      payerMemberId: ownerMemberId,
      shareMemberIds: [ownerMemberId],
    },
  });
}

When('乙新增分類為{string}的日本旅行支出', async ({ world }, category: '交通' | '餐飲') => {
  await add(world, category);
});

Given('乙已在日本旅行保存未分類支出', async ({ world }) => {
  await add(world, null);
  status(world, 201);
  expect(await body(world)).toMatchObject({ category: null, revision: '0' });
});

Given('甲已清除日本旅行唯一一筆支出的交通分類', async ({ world }) => {
  const { owner, trip } = world.get<Authority>('share-category:authority');
  const id = world.get<string>('share-category:transport-expense');
  world.response = await world.api.patch(`/api/trips/${trip.id}/expenses/${id}`, {
    headers: {
      cookie: owner.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': randomUUID(),
      'X-Expected-Expense-Revision': '0',
    },
    data: { categoryId: null },
  });
  status(world, 200);
  expect(await body(world)).toMatchObject({ category: null, revision: '1' });
  const source = await snapshotSplittingSources(world, trip.id);
  expect(source.expenses.every((expense) => expense.category_id === null)).toBe(true);
});

When('乙將自己的日本旅行支出改為交通', async ({ world }) => {
  const { trip, collaborator, categories } = world.get<Authority>('share-category:authority');
  const id = world.get<string>('share-category:item');
  const operationId = randomUUID();
  world.set('share-category:operation', operationId);
  world.set('share-category:editing', true);
  world.set('share-category:before', await snapshot(world, trip.id));
  world.response = await world.api.patch(`/api/trips/${trip.id}/expenses/${id}`, {
    headers: {
      cookie: collaborator.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': operationId,
      'X-Expected-Expense-Revision': '0',
    },
    data: { categoryId: categories.交通 },
  });
});

Then('同一筆支出保存交通分類及乙的建立者身分', async ({ world }) => {
  const { trip, collaborator, categories, ownerMemberId } = world.get<Authority>(
    'share-category:authority',
  );
  const id = world.get<string>('share-category:item');
  const editing = world.state.has('share-category:editing');
  status(world, editing ? 200 : 201);
  expect(await body(world)).toMatchObject({
    id,
    revision: editing ? '1' : '0',
    creatorAccountId: collaborator.id,
    category: { id: categories.交通, name: '交通' },
  });
  const before = world.get<Awaited<ReturnType<typeof snapshot>>>('share-category:before');
  const after = await snapshot(world, trip.id);
  expect(after.sources.expenses).toContainEqual(
    expect.objectContaining({
      id,
      category_id: categories.交通,
      creator_account_id: collaborator.id,
      payer_member_id: ownerMemberId,
      revision: editing ? '1' : '0',
    }),
  );
  expect(after.other).toEqual(before.other);
  const shares = after.sources.shares.filter((share) => share.expense_id === id);
  expect(shares).toEqual([expect.objectContaining({ member_id: ownerMemberId })]);
  const operationId = world.get<string>('share-category:operation');
  expect(after.receipts.filter((row) => row.operation_id !== operationId)).toEqual(before.receipts);
  expect(after.receipts.filter((row) => row.operation_id === operationId)).toEqual([
    expect.objectContaining({
      kind: editing ? 'update_expense' : 'create_expense',
      actor_account_id: collaborator.id,
      result_id: id,
    }),
  ]);
});

Then('分類不可用且帳務與操作收據不變', async ({ world }) => {
  const { trip } = world.get<Authority>('share-category:authority');
  status(world, 404);
  expect(await body(world)).toEqual({ code: 'NOT_FOUND', message: '找不到這筆資料。' });
  expect(await snapshot(world, trip.id)).toEqual(world.get('share-category:before'));
});
