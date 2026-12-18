import { randomUUID } from 'node:crypto';
import type { Page, Response } from '@playwright/test';
import { expect } from '@playwright/test';
import type { ExactAmount } from '@split-ledger/shared';
import type { SettlementView } from '../../../src/features/settlement/types.js';
import type { Repayment } from '../../../src/features/repayments/types.js';
import {
  callApi,
  seedCategory,
  seedIdentity,
  seedTrip,
} from '../../../../api/tests/support/seed.js';
import {
  seedApprovedClaim,
  seedShare,
} from '../../../../api/tests/support/sharing/share-fixture.js';
import { snapshotSplittingSources } from '../../../../api/tests/support/splitting/expense-fixture.js';
import type { LedgerWorld } from '../../../../api/tests/support/world.js';
import { login } from '../browser.js';

export const ticket = { item: '車票', amount: '600', currencyCode: 'JPY', spentOn: '2027-03-11' };

export function waitRead(page: Page, path: string, search?: string) {
  return page.waitForResponse((response) => {
    const url = new URL(response.url());

    return (
      response.request().method() === 'GET' &&
      url.pathname === path &&
      (search === undefined || url.search === search)
    );
  });
}

export async function read<T>(response: Response) {
  expect(response.status(), response.url()).toBe(200);

  return (await response.json()) as T;
}

export function exactAmount(numerator: string, minorUnit = 0): ExactAmount {
  return { numerator, denominator: '1', minorUnit };
}

export async function prepareTrip(page: Page, world: LedgerWorld) {
  const trip = await seedTrip(world, '日本旅行', '甲', {
    startDate: '2027-03-11',
    endDate: '2027-03-12',
  });
  const {
    rows: [owner],
  } = await world.db.query<{ id: string }>(
    "SELECT id FROM trip_members WHERE trip_id=$1 AND role='owner'",
    [trip.id],
  );
  const companionId = randomUUID();
  await world.db.query(
    "INSERT INTO trip_members(id,owner_id,trip_id,role,name,is_active) VALUES($1,$2,$3,'companion','小美',true)",
    [companionId, trip.owner_id, trip.id],
  );
  const collaborator = await seedIdentity(world, '乙');
  await page.setViewportSize(
    process.env.SHARED_LEDGER_DESKTOP === '1'
      ? { width: 1440, height: 900 }
      : { width: 390, height: 844 },
  );
  const ledger = {
    trip,
    ownerMemberId: owner!.id,
    companionId,
    collaborator,
    path: `/trips/${trip.id}`,
    apiPath: `/api/trips/${trip.id}`,
    shareMemberIds: [owner!.id, companionId],
  };
  world.set('shared-ledger:trip', ledger);

  return ledger;
}

export type SharedLedger = Awaited<ReturnType<typeof prepareTrip>>;

export async function writeExpense(
  world: LedgerWorld,
  ledger: SharedLedger,
  data: typeof ticket,
  categoryId: string | null,
  actor = '甲',
) {
  const id = randomUUID();
  const response = await world.api.post(`${ledger.apiPath}/expenses`, {
    headers: {
      cookie: world.users.get(actor)!.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': randomUUID(),
    },
    data: {
      ...data,
      id,
      categoryId,
      payerMemberId: ledger.ownerMemberId,
      shareMemberIds: ledger.shareMemberIds,
    },
  });
  expect(response.status()).toBe(201);

  return id;
}

export async function prepareLinkedHistory(page: Page, world: LedgerWorld) {
  const ledger = await prepareTrip(page, world);
  const { trip, apiPath, ownerMemberId, companionId, collaborator } = ledger;
  await world.db.query('UPDATE trips SET simplify_debts=false WHERE id=$1', [trip.id]);
  const transport = await seedCategory(world, '交通');
  const dining = await seedCategory(world, '餐飲');
  const entertainment = await seedCategory(world, '娛樂');
  await writeExpense(world, ledger, ticket, transport.id);
  await writeExpense(world, ledger, { ...ticket, item: '午餐', amount: '400' }, dining.id);
  await writeExpense(
    world,
    ledger,
    { ...ticket, item: '門票', amount: '40', currencyCode: 'USD' },
    entertainment.id,
  );
  await writeExpense(
    world,
    ledger,
    { ...ticket, item: '伴手禮', amount: '200', currencyCode: 'TWD' },
    null,
  );
  const repayment = await callApi(world, 'POST', apiPath + '/repayments', {
    id: randomUUID(),
    payerMemberId: companionId,
    payeeMemberId: ownerMemberId,
    amount: '100',
    currencyCode: 'JPY',
    paidOn: '2027-03-11',
  });
  expect(repayment.status()).toBe(201);
  const projection = await callApi(world, 'GET', apiPath + '/settlement');
  expect(projection.status()).toBe(200);
  const settlement = (await projection.json()) as {
    accountingRevision: string;
    arrangements: { key: string; currencyCode: string; amount: ExactAmount }[];
  };
  const twd = settlement.arrangements.find((row) => row.currencyCode === 'TWD');
  expect(twd).toMatchObject({ amount: exactAmount('10000', 2) });
  const settle = await callApi(world, 'POST', apiPath + '/settlements', {
    id: randomUUID(),
    repaymentId: randomUUID(),
    arrangementKey: twd!.key,
    accountingRevision: settlement.accountingRevision,
    debtorMemberId: companionId,
    creditorMemberId: ownerMemberId,
    currencyCode: 'TWD',
    expectedAmount: twd!.amount,
    paidAmount: '100',
    paidOn: '2027-03-12',
  });
  expect(settle.status()).toBe(201);
  const { shareId } = await seedShare(world, trip, collaborator);
  await seedApprovedClaim(world, trip, shareId, companionId);
  const sources = await snapshotSplittingSources(world, trip.id);
  expect(sources.expenses).toHaveLength(4);
  expect(sources.shares).toHaveLength(8);
  expect(sources.repayments).toHaveLength(2);
  expect(sources.settlements).toHaveLength(1);
  expect(sources.adjustments).toHaveLength(2);
  world.set('shared-ledger:before', sources);
  await login(page, world, '乙');
}

export const amyPhotoUrl = 'https://images.example.test/amy.png';

export async function prepareMobileSettlement(
  world: LedgerWorld,
  arrangement: '單筆' | '多筆',
  includeOtherCurrencies = true,
  amyYenAmount = arrangement === '單筆' ? '12000' : '8000',
) {
  const trip = await seedTrip(
    world,
    includeOtherCurrencies ? '手機結算旅行' : `東京五日 · ${arrangement}`,
    'Amy',
    {
      startDate: '2027-03-11',
      endDate: '2027-03-12',
    },
  );
  const apiPath = `/api/trips/${trip.id}`;
  const amy = await seedIdentity(world, 'Amy');
  const bob = await seedIdentity(world, 'Bob');
  const carol = await seedIdentity(world, 'Carol');
  await world.db.query('UPDATE auth."user" SET image=$2 WHERE id=$1', [amy.id, amyPhotoUrl]);
  await world.db.query('UPDATE trips SET simplify_debts=false WHERE id=$1', [trip.id]);
  const {
    rows: [owner],
  } = await world.db.query<{ id: string }>(
    "SELECT id FROM trip_members WHERE trip_id=$1 AND role='owner'",
    [trip.id],
  );
  const memberIds = { Amy: owner!.id, Bob: randomUUID(), Dana: randomUUID() };
  const companions =
    includeOtherCurrencies || arrangement === '多筆'
      ? (['Bob', 'Dana'] as const)
      : (['Bob'] as const);
  for (const name of companions) {
    expect(
      (
        await callApi(world, 'POST', apiPath + '/members', { id: memberIds[name], name }, 'Amy')
      ).status(),
    ).toBe(201);
  }
  const yenExpense = {
    item: '日圓車票',
    amount: amyYenAmount,
    currencyCode: 'JPY',
    payer: 'Amy',
    debtor: 'Bob',
  } as const;
  const otherCurrencies = [
    { item: '美元車票', amount: '50', currencyCode: 'USD', payer: 'Dana', debtor: 'Bob' },
    { item: '歐元車票', amount: '10', currencyCode: 'EUR', payer: 'Amy', debtor: 'Dana' },
  ] as const;
  const danaExpense = {
    item: '日圓餐費',
    amount: '4000',
    currencyCode: 'JPY',
    payer: 'Dana',
    debtor: 'Bob',
  } as const;
  const expenses = [
    yenExpense,
    ...(arrangement === '多筆' ? [danaExpense] : []),
    ...(includeOtherCurrencies
      ? otherCurrencies
      : [
          {
            item: '自付交通費',
            amount: '200',
            currencyCode: 'TWD',
            payer: 'Amy',
            debtor: 'Amy',
          } as const,
        ]),
  ];
  for (const { payer, debtor, ...expense } of expenses) {
    const response = await callApi(
      world,
      'POST',
      apiPath + '/expenses',
      {
        ...expense,
        id: randomUUID(),
        spentOn: ticket.spentOn,
        payerMemberId: memberIds[payer],
        shareMemberIds: [memberIds[debtor]],
      },
      'Amy',
    );
    expect(response.status()).toBe(201);
  }

  const { shareId } = await seedShare(world, trip, bob);
  await seedApprovedClaim(world, trip, shareId, memberIds.Bob);
  await seedShare(world, trip, carol);

  return {
    trip,
    apiPath,
    path: `/trips/${trip.id}`,
    memberIds,
    before: await readMobileSettlement(world, apiPath, 'Amy'),
  };
}

export async function readMobileSettlement(
  world: LedgerWorld,
  apiPath: string,
  actor: 'Amy' | 'Bob' | 'Carol',
) {
  const settlement = await callApi(world, 'GET', apiPath + '/settlement', undefined, actor);
  expect(settlement.status()).toBe(200);
  const repayments = await callApi(world, 'GET', apiPath + '/repayments', undefined, actor);
  expect(repayments.status()).toBe(200);

  return {
    settlement: (await settlement.json()) as SettlementView,
    repayments: ((await repayments.json()) as { items: Repayment[] }).items,
  };
}

export async function mockAmyPhoto(page: Page) {
  await page.route(amyPhotoUrl, (route) =>
    route.fulfill({
      contentType: 'image/png',
      body: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGMwaSpYf+oDw601RUqhMwEu8waYp7UpcgAAAABJRU5ErkJggg==',
        'base64',
      ),
    }),
  );
}
