import { Given, When, Then, expect } from '../../../support/fixtures.js';
import type { LedgerWorld } from '../../../support/world.js';
import { seedQuickExpenseTrip } from '../../../support/quick-expense-entry.js';
import { callApi, seedExpense, seedIdentity } from '../../../support/seed.js';
import { snapshotSplittingSources } from '../../../support/splitting/expense-fixture.js';

type SourceRow = readonly [item: string, category?: string, currency?: string, id?: string];

const sources = {
  品項排序: [
    ['早餐', '其他'],
    ['早餐', '餐飲'],
    ['早餐', '餐飲'],
    ['車票', '交通'],
    ['咖啡', '餐飲'],
    ['門票', '娛樂'],
    ['午餐', '餐飲'],
    ['早餐', '餐飲'],
  ],
  幣別排序: [
    ['車票', undefined, 'JPY'],
    ['咖啡', undefined, 'JPY'],
    ['早餐', undefined, 'TWD'],
    ['午餐', undefined, 'USD'],
    ['門票', undefined, 'JPY'],
    ['晚餐', undefined, 'EUR'],
  ],
  同時記錄: [
    ['甲票', undefined, 'JPY', '00000000-0000-4000-8000-000000000001'],
    ['乙票', undefined, 'JPY', '00000000-0000-4000-8000-000000000002'],
  ],
  空旅行: [],
  隔離與刪除: [['早餐', '餐飲']],
  已撤權: [['早餐', '餐飲']],
} satisfies Record<string, readonly SourceRow[]>;

Given(/^近期快選旅行的支出來源為「([^」]+)」$/, async ({ world }, scenario: string) => {
  if (!Object.hasOwn(sources, scenario))
    throw new Error(`Unknown recent source scenario: ${scenario}`);

  const fixture = await seedQuickExpenseTrip(world, {
    shareState: scenario === '已撤權' ? 'ended' : 'active',
  });
  const { trip, collaborator, owner } = fixture;
  const rows: readonly SourceRow[] = sources[scenario as keyof typeof sources];

  for (const [index, [item, categoryName, currencyCode = 'JPY', id]] of rows.entries()) {
    await seedExpense(world, {
      item,
      categoryName: categoryName ?? null,
      currencyCode,
      amount: 100,
      owner,
      creator: index % 2 === 0 && scenario !== '已撤權' ? collaborator : owner,
      tripName: trip.name,
      spentOn: index === 0 ? '2027-01-01' : '2027-03-11',
      createdAt: new Date(
        Date.UTC(2027, 2, 15, 0, scenario === '同時記錄' ? 0 : 30 - index),
      ).toISOString(),
      ...(id ? { id } : {}),
    });
  }

  if (scenario === '隔離與刪除') {
    await seedExpense(world, {
      tripName: '台南旅行',
      item: '跨旅費',
      amount: 100,
      currencyCode: 'USD',
    });
    const removed = await seedExpense(world, { item: '已刪費', amount: 100, currencyCode: 'TWD' });
    const identity = await seedIdentity(world, owner);
    const response = await world.api.delete(`/api/trips/${trip.id}/expenses/${removed.id}`, {
      headers: {
        cookie: identity.cookie,
        origin: world.get<string>('webOrigin'),
        'X-Operation-Id': removed.id,
        'X-Expected-Expense-Revision': '0',
      },
    });
    expect(response.status()).toBe(204);
    world.set('quick-expense:removed', removed.id);
  }

  const snapshot = await snapshotSplittingSources(world, trip.id);
  expect(snapshot.expenses).toHaveLength(rows.length);
  expect(snapshot.shares).toHaveLength(rows.length);
  world.set('quick-expense:fixture', fixture);
  world.set('quick-expense:before', snapshot);
});

When('共享旅伴讀取該旅行近期選項', async ({ world }) => {
  const { trip, collaborator } =
    world.get<Awaited<ReturnType<typeof seedQuickExpenseTrip>>>('quick-expense:fixture');

  await callApi(
    world,
    'GET',
    `/api/trips/${trip.id}/recent-expense-options`,
    undefined,
    collaborator,
  );
});

async function recentPayload(world: LedgerWorld) {
  const { trip } =
    world.get<Awaited<ReturnType<typeof seedQuickExpenseTrip>>>('quick-expense:fixture');
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('quick-expense:before'));
  expect(world.response?.status(), 'Recent options HTTP status').toBe(200);

  return world.response!.json();
}

Then('近期品項依序為：', async ({ world }, table) => {
  const payload = await recentPayload(world);
  const { trip } =
    world.get<Awaited<ReturnType<typeof seedQuickExpenseTrip>>>('quick-expense:fixture');
  const { rows } = await world.db.query<{ item: string; id: string | null; name: string | null }>(
    `SELECT e.item, c.id, c.name FROM expenses e LEFT JOIN categories c ON c.id=e.category_id
     WHERE e.trip_id=$1 ORDER BY e.created_at DESC, e.id DESC`,
    [trip.id],
  );
  const ordered = new Map<
    string,
    { item: string; category: { id: string; name: string } | null }
  >();
  for (const { item, id, name } of rows) {
    const key = JSON.stringify([item, id]);
    if (!ordered.has(key))
      ordered.set(key, { item, category: id === null ? null : { id, name: name! } });
  }
  const expected = [...ordered.values()].slice(0, 5);
  expect(expected.map(({ item, category }) => [item, category?.name ?? '未分類'])).toEqual(
    table.rows(),
  );
  expect(payload.items).toEqual(expected);
});

Then('近期幣別依序為：', async ({ world }, table) => {
  const payload = await recentPayload(world);
  const { trip } =
    world.get<Awaited<ReturnType<typeof seedQuickExpenseTrip>>>('quick-expense:fixture');
  const { rows } = await world.db.query<{ currency_code: string }>(
    'SELECT currency_code FROM expenses WHERE trip_id=$1 ORDER BY created_at DESC, id DESC',
    [trip.id],
  );
  const expected = [...new Set(rows.map(({ currency_code }) => currency_code))].slice(0, 3);
  expect(expected).toEqual(table.rows().map(([code]: string[]) => code));
  expect(payload.currencies).toEqual(expected);
});

Then('近期品項與幣別均為空', async ({ world }) => {
  expect(
    world.get<Awaited<ReturnType<typeof snapshotSplittingSources>>>('quick-expense:before')
      .expenses,
  ).toEqual([]);
  expect(await recentPayload(world)).toEqual({ items: [], currencies: [] });
});

Then('近期選項只含本旅行現存支出', async ({ world }) => {
  const payload = await recentPayload(world);
  const { trip } =
    world.get<Awaited<ReturnType<typeof seedQuickExpenseTrip>>>('quick-expense:fixture');
  const {
    rows: [category],
  } = await world.db.query('SELECT id, name FROM categories WHERE owner_id=$1 AND name=$2', [
    trip.owner_id,
    '餐飲',
  ]);
  const removedId = world.get<string>('quick-expense:removed');
  const { rows: excluded } = await world.db.query<{ item: string }>(
    'SELECT item FROM expenses WHERE id=$1 OR (owner_id=$2 AND trip_id<>$3) ORDER BY item',
    [removedId, trip.owner_id, trip.id],
  );
  expect(excluded).toEqual([{ item: '跨旅費' }]);
  expect(payload).toEqual({ items: [{ item: '早餐', category }], currencies: ['JPY'] });
});

Then('近期選項讀取遭拒且不洩漏旅行資料', async ({ world }) => {
  const { trip, shareId } =
    world.get<Awaited<ReturnType<typeof seedQuickExpenseTrip>>>('quick-expense:fixture');
  const { rows } = await world.db.query(
    'SELECT ended_at FROM trip_shares WHERE id=$1 AND trip_id=$2',
    [shareId, trip.id],
  );
  expect(rows).toEqual([{ ended_at: expect.any(Date) }]);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('quick-expense:before'));
  expect(world.response?.status()).toBe(404);
  const payload = await world.response!.json();
  expect(payload, 'Recent options authorization response').toEqual({
    code: 'NOT_FOUND',
    message: expect.any(String),
  });
  expect(payload.message).not.toContain('早餐');
});
