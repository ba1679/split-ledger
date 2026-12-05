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
