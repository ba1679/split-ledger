import { managementSnapshot } from '../../support/trip-management/baseline.js';
import { snapshotSplittingSources } from '../../support/splitting/expense-fixture.js';
import { randomBytes, randomUUID } from 'node:crypto';
import type { LedgerWorld } from '../../support/world.js';
import { body, status } from '../../support/backend.js';
import { expect, Given, Then, When } from '../../support/fixtures.js';
import {
  callApi,
  requireProductTable,
  type SeedTrip,
  type SeedCategory,
  seedCategory,
  seedIdentity,
} from '../../support/seed.js';
import {
  seedSharedLedgerRecords,
  seedYenDebt,
  type SharedLedgerRecords,
  type YenDebtFixture,
} from '../../support/sharing/accounting-fixture.js';
import { seedPendingInvitation, seedShare } from '../../support/sharing/share-fixture.js';

Given('甲擁有含帳務資料的日本旅行與另一趟台南旅行', async ({ world }) => {
  const japan = await seedSharedLedgerRecords(world, '日本旅行', '4', '#6d8fac', '1000');
  const tainan = await seedSharedLedgerRecords(world, '台南旅行', '7', '#d0a26c', '2000');
  const privateCategory = await seedCategory(world, '甲的未使用分類');
  const invitee = await seedIdentity(world, '乙');
  const other = await seedIdentity(world, '丙');

  expect(japan.trip.id).not.toBe(tainan.trip.id);
  expect(japan.thumbnail).not.toEqual(tainan.thumbnail);
  expect(invitee.id).not.toBe(other.id);
  expect(japan.source.expenses.every(({ category_id }) => category_id !== privateCategory.id)).toBe(
    true,
  );
  world.set('sharing:日本旅行', japan);
  world.set('sharing:台南旅行', tainan);
  world.set('sharing:privateCategory', privateCategory);
});

Given('乙只有日本旅行的有效共享權限', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const member = world.users.get('乙')!;
  const { shareId } = await seedShare(world, trip, member);
  world.set('sharing:乙-share', shareId);

  const shares = await world.db.query(
    'SELECT id,trip_id,account_id FROM trip_shares WHERE account_id=ANY($1::text[]) AND ended_at IS NULL',
    [[member.id, world.users.get('丙')!.id]],
  );
  expect(shares.rows).toEqual([{ id: shareId, trip_id: trip.id, account_id: member.id }]);
});

When('乙查閱日本旅行的{string}', async ({ world }, resource: string) => {
  const japan = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const suffix: Record<string, string> = {
    旅行詳情: '',
    縮圖: `/thumbnail/${japan.thumbnailRevision}`,
    同行者: '/members',
    支出清單: '/expenses',
    單筆支出: `/expenses/${japan.expenseId}`,
    團體總額: '/totals',
    團體分類分析: '/expense-analysis',
    還款清單: '/repayments',
    結清紀錄: `/settlements/${japan.settlementId}`,
    結算: '/settlement',
  };
  expect(Object.hasOwn(suffix, resource)).toBe(true);

  await callApi(world, 'GET', `/api/trips/${japan.trip.id}${suffix[resource]}`, undefined, '乙');
});

Then('共享讀取回傳日本旅行的{string}', async ({ world }, resource: string) => {
  const japan = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const tainan = world.get<SharedLedgerRecords>('sharing:台南旅行');
  status(world, 200);

  if (resource === '縮圖') {
    expect(await world.response!.body()).toEqual(japan.thumbnail);
    expect(world.response!.headers()).toMatchObject({
      'content-type': 'image/webp',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    });

    return;
  }

  const result = await body(world);
  const json = JSON.stringify(result);
  for (const foreign of [tainan.trip.id, tainan.trip.name, tainan.category.id, tainan.expenseId])
    expect(json).not.toContain(foreign);

  const tripId = japan.trip.id;
  const yen = { numerator: '400', denominator: '1', minorUnit: 0 };
  const payerMemberId = japan.companionId;
  const payeeMemberId = japan.ownerMemberId;
  const memberIds = [payeeMemberId, payerMemberId].sort();
  const expense = {
    id: japan.expenseId,
    tripId,
    item: japan.item,
    amount: '1000',
    currencyCode: 'JPY',
    category: { id: japan.category.id, name: japan.category.name },
    shares: memberIds.map((memberId) => ({
      memberId,
      amount: { numerator: '500', denominator: '1', minorUnit: 0 },
    })),
  };
  const repayment = {
    id: japan.repaymentId,
    tripId,
    payerMemberId,
    payeeMemberId,
    amount: '100',
    currencyCode: 'JPY',
  };
  switch (resource) {
    case '旅行詳情':
      expect(result).toMatchObject({
        id: tripId,
        name: japan.trip.name,
        access: {
          role: 'collaborator',
          activeShareId: world.get('sharing:乙-share'),
          linkedMemberId: null,
        },
      });
      break;
    case '同行者': {
      const members = (result.items as { id: string }[]).map(({ id }) => id);
      expect(members.sort()).toEqual(memberIds);
      break;
    }
    case '支出清單':
      expect(result.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining(expense),
          expect.objectContaining({
            id: japan.settledExpenseId,
            tripId,
            amount: '200.00',
            currencyCode: 'TWD',
            category: { id: japan.category.id, name: japan.category.name },
            shares: memberIds.map((memberId) => ({
              memberId,
              amount: { numerator: '10000', denominator: '1', minorUnit: 2 },
            })),
          }),
        ]),
      );
      expect(result.items).toHaveLength(2);
      break;
    case '單筆支出':
      expect(result).toMatchObject(expense);
      break;
    case '團體總額':
      expect(result.totals).toEqual([
        { currencyCode: 'JPY', minorUnit: 0, amount: '1000' },
        { currencyCode: 'TWD', minorUnit: 2, amount: '200.00' },
      ]);
      break;
    case '團體分類分析':
      expect(result).toMatchObject({
        tripId,
        hasSharedExpenses: true,
        currencies: [
          {
            currencyCode: 'JPY',
            group: { total: { numerator: '1000', denominator: '1', minorUnit: 0 } },
          },
          {
            currencyCode: 'TWD',
            group: { total: { numerator: '20000', denominator: '1', minorUnit: 2 } },
          },
        ],
      });
      break;
    case '還款清單':
      expect(result.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining(repayment),
          expect.objectContaining({
            id: japan.settlementRepaymentId,
            amount: '100.00',
            currencyCode: 'TWD',
            payerMemberId,
            payeeMemberId,
          }),
        ]),
      );
      expect(result.items).toHaveLength(2);
      break;
    case '結清紀錄':
      expect(result).toMatchObject({
        id: japan.settlementId,
        tripId,
        currencyCode: 'TWD',
        repayment: { id: japan.settlementRepaymentId, amount: '100.00' },
      });
      break;
    case '結算':
      expect(result.arrangements).toMatchObject([
        {
          debtorMemberId: payerMemberId,
          creditorMemberId: payeeMemberId,
          currencyCode: 'JPY',
          amount: yen,
        },
      ]);
      break;
    default:
      throw new Error(`Unknown shared trip resource: ${resource}`);
  }
});

Given('日本旅行另有一筆已結束的共享', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const { shareId } = await seedShare(world, trip, world.users.get('丙')!, 'ended');

  world.set('sharing:丙-ended-share', shareId);
});

When('甲列出日本旅行的共享成員', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('sharing:日本旅行');

  await callApi(world, 'GET', `/api/trips/${trip.id}/shares`);
});

Then('共享成員清單只有一筆乙的有效權限', async ({ world }) => {
  const { trip } = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const invitee = world.users.get('乙')!;
  status(world, 200);
  expect(await body(world)).toEqual({
    items: [
      {
        id: world.get('sharing:乙-share'),
        tripId: trip.id,
        accountId: invitee.id,
        accountName: invitee.name,
        invitedEmail: invitee.email,
        linkedMemberId: null,
        joinedAt: expect.any(String),
      },
    ],
  });
});

Given('甲在日本旅行已登記小美對甲 JPY 100 還款', async ({ world }) => {
  const japan = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const { rows } = await world.db.query(
    'SELECT id, payer_member_id, payee_member_id, amount_minor, currency_code, kind FROM repayments WHERE trip_id=$1 AND currency_code=$2',
    [japan.trip.id, 'JPY'],
  );

  expect(rows).toEqual([
    {
      id: japan.repaymentId,
      payer_member_id: japan.companionId,
      payee_member_id: japan.ownerMemberId,
      amount_minor: '100',
      currency_code: 'JPY',
      kind: 'independent',
    },
  ]);
});

When('乙重新查閱已登記還款的{string}', async ({ world }, resource: string) => {
  const { trip } = world.get<SharedLedgerRecords>('sharing:日本旅行');
  expect(['還款', '結算']).toContain(resource);
  const endpoint = resource === '還款' ? 'repayments' : 'settlement';

  await callApi(world, 'GET', `/api/trips/${trip.id}/${endpoint}`, undefined, '乙');
});

Then('讀取{string}反映原還款', async ({ world }, resource: string) => {
  const japan = world.get<SharedLedgerRecords>('sharing:日本旅行');
  status(world, 200);
  const result = await body(world);

  if (resource === '還款') {
    expect(result.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: japan.repaymentId,
          payerMemberId: japan.companionId,
          payeeMemberId: japan.ownerMemberId,
          amount: '100',
          currencyCode: 'JPY',
        }),
      ]),
    );
  } else {
    expect(resource).toBe('結算');
    expect(result.arrangements).toMatchObject([
      {
        debtorMemberId: japan.companionId,
        creditorMemberId: japan.ownerMemberId,
        currencyCode: 'JPY',
        amount: { numerator: '400', denominator: '1', minorUnit: 0 },
      },
    ]);
  }
});

Given('甲與乙共享的日本旅行中小美尚欠甲 JPY 500', async ({ world }) => {
  const baseline = await seedYenDebt(world);
  world.set('sharing:outstanding', baseline);

  await seedShare(world, baseline.trip, await seedIdentity(world, '乙'));
});

When('甲在日本旅行登記小美向甲還款 JPY 100', async ({ world }) => {
  const { trip, ownerMemberId, companionId } = world.get<YenDebtFixture>('sharing:outstanding');
  const id = randomUUID();
  world.set('sharing:repayment-command-id', id);

  await callApi(world, 'POST', `/api/trips/${trip.id}/repayments`, {
    id,
    payerMemberId: companionId,
    payeeMemberId: ownerMemberId,
    amount: '100',
    currencyCode: 'JPY',
    paidOn: '2027-03-11',
  });
});

Then('帳本新增一筆獨立還款且小美尚欠甲 JPY 400', async ({ world }) => {
  const { trip, ownerMemberId, companionId, before } =
    world.get<YenDebtFixture>('sharing:outstanding');
  const repaymentId = world.get('sharing:repayment-command-id');
  status(world, 201);
  const actual = await snapshotSplittingSources(world, trip.id);

  expect(actual.repayments).toHaveLength(1);
  expect(actual.repayments[0]).toMatchObject({
    id: repaymentId,
    payer_member_id: companionId,
    payee_member_id: ownerMemberId,
    amount_minor: '100',
    currency_code: 'JPY',
    kind: 'independent',
  });
  expect(actual.expenses).toEqual(before.expenses);
  expect(actual.shares).toEqual(before.shares);
  expect(actual.settlements).toEqual(before.settlements);
  expect(actual.adjustments).toEqual(before.adjustments);
  expect(BigInt(String(actual.trips[0]!.accounting_revision))).toBe(
    BigInt(String(before.trips[0]!.accounting_revision)) + 1n,
  );

  await callApi(world, 'GET', `/api/trips/${trip.id}/settlement`);
  status(world, 200);
  expect((await body(world)).arrangements).toMatchObject([
    {
      debtorMemberId: companionId,
      creditorMemberId: ownerMemberId,
      currencyCode: 'JPY',
      amount: { numerator: '400', denominator: '1', minorUnit: 0 },
    },
  ]);
});

async function setTripLifecycle(
  world: LedgerWorld,
  trip: SeedTrip,
  command: 'trash' | 'restore' | 'purge',
) {
  const before = await world.db.query<{ lifecycle_revision: string }>(
    'SELECT lifecycle_revision FROM trips WHERE id=$1',
    [trip.id],
  );
  expect(before.rows).toHaveLength(1);
  await callApi(world, 'POST', `/api/trips/${trip.id}/${command}`, {
    operationId: randomUUID(),
    expectedLifecycleRevision: String(before.rows[0]!.lifecycle_revision),
  });
  status(world, 200);
}

async function arrangeTripRelationship(world: LedgerWorld, relationship: string) {
  const { trip } = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const invitee = world.users.get('乙')!;
  world.set('sharing:reader', relationship === '丙切換登入' ? '丙' : '乙');

  switch (relationship) {
    case '乙待接受':
      await seedPendingInvitation(world, trip, invitee);
      break;
    case '乙已結束':
      await seedShare(world, trip, invitee, 'ended');
      break;
    case '乙遇永久刪除':
      await setTripLifecycle(world, trip, 'trash');
      await setTripLifecycle(world, trip, 'purge');
      expect((await world.db.query('SELECT id FROM trips WHERE id=$1', [trip.id])).rows).toEqual(
        [],
      );
      break;
    case '乙遇垃圾桶':
    case '乙復原':
    case '乙有效':
    case '丙切換登入': {
      const { shareId } = await seedShare(world, trip, invitee);
      world.set('sharing:乙-share', shareId);
      if (relationship === '乙遇垃圾桶' || relationship === '乙復原')
        await setTripLifecycle(world, trip, 'trash');
      if (relationship === '乙復原') await setTripLifecycle(world, trip, 'restore');
      break;
    }
    default:
      throw new Error(`Unknown sharing relationship: ${relationship}`);
  }
}

Given('日本旅行對目前登入者的關係為{string}', async ({ world }, relationship: string) => {
  await arrangeTripRelationship(world, relationship);
});

When('目前登入者查閱自己的旅行清單', async ({ world }) => {
  await callApi(world, 'GET', '/api/trips', undefined, world.get<string>('sharing:reader'));
});

Then('清單中日本旅行的筆數為{string}', async ({ world }, count: string) => {
  const japan = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const tainan = world.get<SharedLedgerRecords>('sharing:台南旅行');
  expect(['0', '1']).toContain(count);
  status(world, 200);

  const { items } = await body<{ items: { id: string }[] }>(world);
  const target = items.filter(({ id }) => id === japan.trip.id);
  expect(target).toHaveLength(Number(count));
  if (count === '1')
    expect(target[0]).toMatchObject({
      access: { role: 'collaborator', activeShareId: world.get('sharing:乙-share') },
    });
  expect(items.map(({ id }) => id)).not.toContain(tainan.trip.id);
});

async function snapshotAccessSources(world: LedgerWorld) {
  const records = [
    world.get<SharedLedgerRecords>('sharing:日本旅行'),
    world.get<SharedLedgerRecords>('sharing:台南旅行'),
  ];
  const tripIds = records.map(({ trip }) => trip.id);
  const ledger = [];
  for (const tripId of tripIds) ledger.push(await managementSnapshot(world, tripId));

  const sharing: Record<string, unknown[]> = {};
  for (const table of [
    'trip_invitations',
    'trip_shares',
    'trip_member_claims',
    'shared_operation_receipts',
  ]) {
    await requireProductTable(world, table);
    const result = await world.db.query(
      `SELECT * FROM ${table} WHERE trip_id=ANY($1::uuid[]) ORDER BY to_jsonb(${table})::text`,
      [tripIds],
    );
    sharing[table] = result.rows;
  }

  return { ledger, sharing };
}

Given('讀取目標的共享情境為{string}', async ({ world }, situation: string) => {
  const relationship: Record<string, string> = {
    待接受: '乙待接受',
    共享已結束: '乙已結束',
    垃圾桶: '乙遇垃圾桶',
    永久刪除: '乙遇永久刪除',
    丙登入: '丙切換登入',
    乙有效: '乙有效',
  };
  expect(Object.hasOwn(relationship, situation)).toBe(true);

  await arrangeTripRelationship(world, relationship[situation]!);
  world.set('sharing:isolation-before', await snapshotAccessSources(world));
});

When('目前登入者直接讀取受保護的{string}', async ({ world }, resource: string) => {
  const japan = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const tainan = world.get<SharedLedgerRecords>('sharing:台南旅行');
  const category = world.get<SeedCategory>('sharing:privateCategory');
  const paths: Record<string, string> = {
    日本帳本: `/api/trips/${japan.trip.id}`,
    日本縮圖: `/api/trips/${japan.trip.id}/thumbnail/${japan.thumbnailRevision}`,
    台南帳本: `/api/trips/${tainan.trip.id}`,
    台南縮圖: `/api/trips/${tainan.trip.id}/thumbnail/${tainan.thumbnailRevision}`,
    台南支出: `/api/trips/${tainan.trip.id}/expenses/${tainan.expenseId}`,
    錯置支出: `/api/trips/${japan.trip.id}/expenses/${tainan.expenseId}`,
    甲的分類: `/api/categories/${category.id}`,
  };
  expect(Object.hasOwn(paths, resource)).toBe(true);

  await callApi(world, 'GET', paths[resource]!, undefined, world.get<string>('sharing:reader'));
});

Then('受保護資源回覆找不到且不揭露原內容', async ({ world }) => {
  status(world, 404);
  const denied = await body(world);
  expect(denied).toEqual({ code: 'NOT_FOUND', message: expect.any(String) });
  const category = world.get<SeedCategory>('sharing:privateCategory');
  const japan = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const tainan = world.get<SharedLedgerRecords>('sharing:台南旅行');
  for (const protectedValue of [
    japan.trip.id,
    japan.trip.name,
    japan.expenseId,
    japan.item,
    japan.category.name,
    tainan.trip.id,
    tainan.trip.name,
    tainan.expenseId,
    tainan.item,
    tainan.category.name,
    category.id,
    category.name,
  ])
    expect(denied.message).not.toContain(protectedValue);

  const after = await snapshotAccessSources(world);
  expect(after).toEqual(world.get('sharing:isolation-before'));
});

When('乙嘗試日本旅行的擁有者操作{string}', async ({ world }, operation: string) => {
  const japan = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const root = `/api/trips/${japan.trip.id}`;
  const id = randomUUID();
  const operationId = randomUUID();
  const commands: Record<
    string,
    {
      method: 'PATCH' | 'POST' | 'DELETE';
      suffix: string;
      data?: Record<string, unknown>;
    }
  > = {
    旅行設定: { method: 'PATCH', suffix: '', data: { name: '共享成員改名測試' } },
    簡化結算: { method: 'PATCH', suffix: '', data: { simplifyDebts: true } },
    管理同行者: { method: 'POST', suffix: '/members', data: { id, name: '新同行者' } },
    管理邀請: {
      method: 'POST',
      suffix: '/invitations',
      data: {
        id,
        invitedEmail: world.users.get('丙')!.email,
        token: randomBytes(32).toString('base64url'),
        operationId,
      },
    },
    移除成員: {
      method: 'DELETE',
      suffix: `/shares/${world.get<string>('sharing:乙-share')}`,
    },
    登記還款: {
      method: 'POST',
      suffix: '/repayments',
      data: {
        id,
        payerMemberId: japan.companionId,
        payeeMemberId: japan.ownerMemberId,
        amount: '100',
        currencyCode: 'JPY',
        paidOn: '2027-03-13',
      },
    },
    結清: {
      method: 'POST',
      suffix: '/settlements',
      data: {
        id,
        repaymentId: randomUUID(),
        arrangementKey: japan.yenArrangement.key,
        accountingRevision: japan.accountingRevision,
        debtorMemberId: japan.companionId,
        creditorMemberId: japan.ownerMemberId,
        currencyCode: japan.yenArrangement.currencyCode,
        expectedAmount: japan.yenArrangement.amount,
        paidAmount: '400',
        paidOn: '2027-03-13',
      },
    },
  };
  expect(Object.hasOwn(commands, operation)).toBe(true);
  const { method, suffix, data } = commands[operation]!;
  const origin = world.get<string>('webOrigin');
  world.set('sharing:owner-operation-before', await snapshotAccessSources(world));
  world.set(
    'sharing:owner-operation-denial',
    operation === '結清'
      ? { status: 403, code: 'SETTLEMENT_PAYER_REQUIRED' }
      : { status: 404, code: 'NOT_FOUND' },
  );

  world.response = await world.api.fetch(root + suffix, {
    method,
    headers: {
      cookie: world.users.get('乙')!.cookie,
      origin,
      ...(method === 'DELETE' ? { 'X-Operation-Id': operationId } : {}),
    },
    ...(data === undefined ? {} : { data }),
  });
});

Then('擁有者操作被拒且相關設定或帳務未變更', async ({ world }) => {
  const expected = world.get<{ status: number; code: string }>('sharing:owner-operation-denial');
  status(world, expected.status);
  const denied = await body<{ code: string; message: string }>(world);
  expect(denied).toEqual({ code: expected.code, message: expect.any(String) });

  const japan = world.get<SharedLedgerRecords>('sharing:日本旅行');
  const protectedValues = [
    japan.trip.id,
    japan.trip.name,
    japan.ownerMemberId,
    japan.companionId,
    japan.expenseId,
    japan.item,
    world.get<string>('sharing:乙-share'),
  ];
  for (const account of world.users.values()) protectedValues.push(account.id, account.email);
  for (const value of protectedValues) expect(denied.message).not.toContain(value);

  expect(await snapshotAccessSources(world)).toEqual(world.get('sharing:owner-operation-before'));
});
