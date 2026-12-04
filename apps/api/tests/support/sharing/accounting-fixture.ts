import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import sharp from 'sharp';
import type { ExactAmount } from '@split-ledger/shared';
import { body, status } from '../backend.js';
import { callApi, seedCategory, seedTrip } from '../seed.js';
import { snapshotSplittingSources } from '../splitting/expense-fixture.js';
import type { LedgerWorld } from '../world.js';

interface SettlementFixtureView {
  accountingRevision: string;
  arrangements: { key: string; currencyCode: string; amount: ExactAmount }[];
}

export async function seedSharedLedgerRecords(
  world: LedgerWorld,
  name: string,
  thumbnailRevision: string,
  background: string,
  yenExpense: string,
) {
  const trip = await seedTrip(world, name);
  const category = await seedCategory(world, `${name}交通`);
  const [owner] = (
    await world.db.query<{ id: string }>(
      "SELECT id FROM trip_members WHERE trip_id=$1 AND role='owner'",
      [trip.id],
    )
  ).rows;
  expect(owner).toBeDefined();

  const companionId = randomUUID();
  await world.db.query(
    "INSERT INTO trip_members(id, owner_id, trip_id, role, name, is_active) VALUES($1,$2,$3,'companion',$4,true)",
    [companionId, trip.owner_id, trip.id, name === '日本旅行' ? '小美' : '台南同行者'],
  );

  const thumbnail = await sharp({
    create: { width: 64, height: 48, channels: 3, background },
  })
    .webp()
    .toBuffer();
  await world.db.query('UPDATE trips SET thumbnail_revision=$2 WHERE id=$1', [
    trip.id,
    thumbnailRevision,
  ]);
  await world.db.query(
    'INSERT INTO trip_thumbnails(owner_id,trip_id,image_webp,width,height,updated_at) VALUES($1,$2,$3,64,48,now())',
    [trip.owner_id, trip.id, thumbnail],
  );

  const expenseId = randomUUID();
  const settledExpenseId = randomUUID();
  const item = `${name}車票`;
  const path = `/api/trips/${trip.id}`;
  for (const [id, title, currencyCode, amount] of [
    [expenseId, item, 'JPY', yenExpense],
    [settledExpenseId, `${name}門票`, 'TWD', '200'],
  ] as const) {
    await callApi(world, 'POST', path + '/expenses', {
      id,
      item: title,
      amount,
      currencyCode,
      spentOn: '2027-03-10',
      categoryId: category.id,
      payerMemberId: owner!.id,
      shareMemberIds: [owner!.id, companionId],
    });
    status(world, 201);
  }

  const repaymentId = randomUUID();
  await callApi(world, 'POST', path + '/repayments', {
    id: repaymentId,
    payerMemberId: companionId,
    payeeMemberId: owner!.id,
    amount: '100',
    currencyCode: 'JPY',
    paidOn: '2027-03-11',
  });
  status(world, 201);
  await callApi(world, 'GET', path + '/settlement');
  status(world, 200);
  const settlement = await body<SettlementFixtureView>(world);
  const twd = settlement.arrangements.find(({ currencyCode }) => currencyCode === 'TWD');
  expect(twd).toBeDefined();
  const settlementId = randomUUID();
  const settlementRepaymentId = randomUUID();
  await callApi(world, 'POST', path + '/settlements', {
    id: settlementId,
    repaymentId: settlementRepaymentId,
    arrangementKey: twd!.key,
    accountingRevision: settlement.accountingRevision,
    debtorMemberId: companionId,
    creditorMemberId: owner!.id,
    currencyCode: 'TWD',
    expectedAmount: twd!.amount,
    paidAmount: '100',
    paidOn: '2027-03-12',
  });
  status(world, 201);

  const source = await snapshotSplittingSources(world, trip.id);
  expect(source.members).toHaveLength(2);
  expect(source.expenses).toHaveLength(2);
  expect(source.shares).toHaveLength(4);
  expect(source.repayments).toHaveLength(2);
  expect(source.settlements).toHaveLength(1);
  expect(source.adjustments).toHaveLength(2);

  await callApi(world, 'GET', path + '/settlement');
  status(world, 200);
  const current = await body<SettlementFixtureView>(world);
  const [yenArrangement] = current.arrangements;
  expect(current.arrangements).toHaveLength(1);
  expect(yenArrangement?.currencyCode).toBe('JPY');
  expect(current.accountingRevision).toBe(String(source.trips[0]!.accounting_revision));

  return {
    trip,
    category,
    ownerMemberId: owner!.id,
    companionId,
    thumbnail,
    thumbnailRevision,
    expenseId,
    settledExpenseId,
    repaymentId,
    settlementId,
    settlementRepaymentId,
    item,
    source,
    yenArrangement: yenArrangement!,
    accountingRevision: current.accountingRevision,
  };
}

export type SharedLedgerRecords = Awaited<ReturnType<typeof seedSharedLedgerRecords>>;

export async function seedYenDebt(world: LedgerWorld) {
  const trip = await seedTrip(world, '日本旅行');
  const { rows } = await world.db.query<{ id: string }>(
    "SELECT id FROM trip_members WHERE trip_id=$1 AND role='owner'",
    [trip.id],
  );
  expect(rows).toHaveLength(1);
  const ownerMemberId = rows[0]!.id;
  const companionId = randomUUID();

  await world.db.query(
    "INSERT INTO trip_members(id,owner_id,trip_id,role,name,is_active) VALUES($1,$2,$3,'companion','小美',true)",
    [companionId, trip.owner_id, trip.id],
  );
  await callApi(world, 'POST', `/api/trips/${trip.id}/expenses`, {
    id: randomUUID(), item: '共同車票', amount: '1000', currencyCode: 'JPY', spentOn: '2027-03-10',
    payerMemberId: ownerMemberId, shareMemberIds: [ownerMemberId, companionId],
  });
  status(world, 201);

  const before = await snapshotSplittingSources(world, trip.id);
  expect(before.trips[0]?.simplify_debts).toBe(false);
  expect(before.repayments).toEqual([]);
  expect(before.settlements).toEqual([]);
  expect(before.shares).toHaveLength(2);

  return { trip, ownerMemberId, companionId, before };
}

export type YenDebtFixture = Awaited<ReturnType<typeof seedYenDebt>>;
