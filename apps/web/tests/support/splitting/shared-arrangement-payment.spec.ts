import { randomUUID } from 'node:crypto';
import { callApi } from '../../../../api/tests/support/seed.js';
import {
  seedApprovedClaim,
  seedShare,
} from '../../../../api/tests/support/sharing/share-fixture.js';
import { login } from '../browser.js';
import { test, expect } from '../fixtures.js';
import { prepareTrip, ticket, writeExpense } from './shared-ledger-fixture.js';

test('a shared member records their own partial payment then settles the balance', async ({
  page,
  world,
}) => {
  const ledger = await prepareTrip(page, world);
  const { trip, collaborator, companionId, ownerMemberId, apiPath, path } = ledger;
  await writeExpense(world, ledger, { ...ticket, amount: '1000' }, null);
  await writeExpense(
    world,
    { ...ledger, ownerMemberId: companionId, shareMemberIds: [ownerMemberId] },
    { ...ticket, item: '餐費', amount: '20', currencyCode: 'USD' },
    null,
  );
  const { shareId } = await seedShare(world, trip, collaborator);
  await login(page, world, '乙');
  await page.goto(`${path}/settlement`);
  const own = page.getByRole('group', { name: /小美 付款給 .* JPY/ });
  const other = page.getByRole('group', { name: /付款給 小美 USD/ });
  const record = own.getByRole('link', { name: '記錄付款', exact: true });
  await expect(own).toContainText('JPY 500');
  await expect(record).toHaveCount(0);

  await seedApprovedClaim(world, trip, shareId, companionId);
  await page.reload();
  await expect(record).toBeVisible();
  await expect(other).toContainText('USD 20');
  await expect(other.getByRole('link')).toHaveCount(0);

  const view = await (await callApi(world, 'GET', `${apiPath}/settlement`)).json();
  const reverse = view.arrangements.find(
    (entry: { debtorMemberId: string }) => entry.debtorMemberId === ownerMemberId,
  );
  await page.goto(`${path}/settlements/new?arrangementKey=${encodeURIComponent(reverse.key)}`);
  await expect(page.getByRole('alert')).toHaveText('只能記錄自己的付款。');
  await page.getByRole('link', { name: '返回安排', exact: true }).click();

  await record.click();
  const amount = page.getByLabel('實付金額', { exact: true });
  await expect(amount).toHaveValue('500');
  await amount.fill('300');
  await page.getByRole('button', { name: '記錄部分還款', exact: true }).click();
  await expect(page.getByText(/實付 JPY 300；尚欠 JPY 200/)).toBeVisible();
  await page.getByRole('link', { name: '返回安排', exact: true }).first().click();
  await expect(own).toContainText('JPY 200');

  await record.click();
  await expect(amount).toHaveValue('200');
  await page.getByRole('button', { name: '結清這筆安排', exact: true }).click();
  await expect(page.getByText(/這筆安排已結清/)).toBeVisible();
  await page.getByRole('link', { name: '返回安排', exact: true }).first().click();
  await expect(own).toHaveCount(0);
  await expect(other).toContainText('USD 20');
  const history = await (await callApi(world, 'GET', `${apiPath}/repayments`)).json();
  expect(history.items).toHaveLength(2);
  expect(history.items).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        payerMemberId: companionId,
        payeeMemberId: ownerMemberId,
        amount: '300',
      }),
      expect.objectContaining({
        payerMemberId: companionId,
        payeeMemberId: ownerMemberId,
        amount: '200',
      }),
    ]),
  );
});

test('an open payment form hides its arrangement after the server denies access', async ({
  page,
  world,
}) => {
  const ledger = await prepareTrip(page, world);
  const { trip, collaborator, companionId, apiPath, path } = ledger;
  await writeExpense(world, ledger, { ...ticket, amount: '1000' }, null);
  const { shareId } = await seedShare(world, trip, collaborator);
  await seedApprovedClaim(world, trip, shareId, companionId);
  await login(page, world, '乙');
  await page.goto(`${path}/settlement`);
  await page.getByRole('link', { name: '記錄付款', exact: true }).click();
  const amount = page.getByLabel('實付金額', { exact: true });
  await expect(amount).toHaveValue('500');

  expect(
    (
      await world.api.delete(`${apiPath}/shares/${shareId}`, {
        headers: {
          cookie: world.users.get('甲')!.cookie,
          origin: world.get<string>('webOrigin'),
          'X-Operation-Id': randomUUID(),
        },
      })
    ).status(),
  ).toBe(204);
  await page.getByRole('button', { name: '結清這筆安排', exact: true }).click();
  await expect(page.getByRole('heading', { name: '找不到這趟旅行' })).toBeVisible();
  await expect(amount).toHaveCount(0);
  await expect(page.getByText('JPY 500', { exact: true })).toHaveCount(0);
});

test('a deleted payee invalidates the payment arrangement while shared ledger access remains', async ({
  page,
  world,
}) => {
  const ledger = await prepareTrip(page, world);
  const { trip, collaborator, companionId, apiPath, path } = ledger;
  const payeeId = randomUUID();
  expect(
    (await callApi(world, 'POST', `${apiPath}/members`, { id: payeeId, name: '小明' })).status(),
  ).toBe(201);
  const expenseId = await writeExpense(
    world,
    { ...ledger, ownerMemberId: payeeId, shareMemberIds: [companionId] },
    ticket,
    null,
  );
  const { shareId } = await seedShare(world, trip, collaborator);
  await seedApprovedClaim(world, trip, shareId, companionId);
  await login(page, world, '乙');
  await page.goto(`${path}/settlement`);
  await page.getByRole('link', { name: '記錄付款', exact: true }).click();
  await expect(page.getByLabel('實付金額', { exact: true })).toHaveValue('600');

  expect(
    (
      await world.api.delete(`${apiPath}/expenses/${expenseId}`, {
        headers: {
          cookie: world.users.get('甲')!.cookie,
          origin: world.get<string>('webOrigin'),
          'X-Operation-Id': randomUUID(),
          'X-Expected-Expense-Revision': '0',
        },
      })
    ).status(),
  ).toBe(204);
  expect((await callApi(world, 'DELETE', `${apiPath}/members/${payeeId}`)).status()).toBe(204);
  await page.getByRole('button', { name: '結清這筆安排', exact: true }).click();
  await expect(page.getByText('付款安排已更新，請重新載入後再結清。')).toBeVisible();
  await page.getByRole('button', { name: '重新載入安排', exact: true }).click();
  await expect(page).toHaveURL(`${path}/settlement`);
  await expect(page.getByRole('heading', { name: '誰該付給誰', exact: true })).toBeVisible();
});
