import { randomUUID } from 'node:crypto';
import { test, expect } from '../fixtures.js';
import { login } from '../browser.js';
import { amountInput, expenseLink } from '../expense-helpers.js';
import { prepareTrip, ticket, writeExpense } from './shared-ledger-fixture.js';
import { seedShare } from '../../../../api/tests/support/sharing/share-fixture.js';
import { callApi } from '../../../../api/tests/support/seed.js';

test('reloading an expense preserves local edits while keeping independent remote edits', async ({
  page,
  world,
}) => {
  const data = await prepareTrip(page, world);
  await seedShare(world, data.trip, data.collaborator);
  const id = await writeExpense(world, data, ticket, null, '乙');
  await login(page, world, '乙');
  await page.goto(`${data.path}/expenses/${id}`);
  const item = page.getByLabel('支出項目', { exact: true });
  const save = page.getByRole('button', { name: '儲存支出', exact: true });
  await item.fill('午後車票');
  const ownerEdit = await world.api.patch(`${data.apiPath}/expenses/${id}`, {
    headers: {
      cookie: world.users.get('甲')!.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': randomUUID(),
      'X-Expected-Expense-Revision': '0',
    },
    data: { amount: '900' },
  });
  expect(ownerEdit.status()).toBe(200);
  await save.click();
  await page.getByRole('button', { name: '重新讀取支出', exact: true }).click();
  await expect(item).toHaveValue('午後車票');
  await expect(amountInput(page)).toHaveValue('900');
  await save.click();
  await expect(page).toHaveURL(new RegExp(`${data.path}$`));
  const result = await callApi(world, 'GET', `${data.apiPath}/expenses/${id}`);
  expect(await result.json()).toMatchObject({ item: '午後車票', amount: '900', revision: '2' });
});

for (const unavailable of [false, true]) {
  test(`a shared expense route suppresses cached data when authorization ${unavailable ? 'cannot be verified' : 'is denied'}`, async ({
    page,
    world,
  }) => {
    const data = await prepareTrip(page, world);
    const id = await writeExpense(world, data, ticket, null);
    const { shareId } = await seedShare(world, data.trip, data.collaborator);
    await login(page, world, '乙');
    await page.goto(data.path);
    await expenseLink(page, ticket.item).click();
    const item = page.getByRole('textbox', { name: '支出項目', exact: true });
    await expect(item).toHaveValue(ticket.item);
    await page.getByRole('link', { name: data.trip.name, exact: true }).click();
    await expect(expenseLink(page, ticket.item)).toBeVisible();

    const removed = await world.api.delete(`${data.apiPath}/shares/${shareId}`, {
      headers: {
        cookie: world.users.get('甲')!.cookie,
        origin: world.get<string>('webOrigin'),
        'X-Operation-Id': randomUUID(),
      },
    });
    expect(removed.status()).toBe(204);
    let release = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(`**${data.apiPath}`, async (route) => {
      await gate;
      if (unavailable) await route.fulfill({ status: 503, json: { code: 'SERVICE_UNAVAILABLE' } });
      else await route.continue();
    });
    await page.route(`**${data.apiPath}/expenses/${id}`, async (route) => {
      await gate;
      if (unavailable) await route.fulfill({ status: 503, json: { code: 'SERVICE_UNAVAILABLE' } });
      else await route.continue();
    });
    try {
      await expenseLink(page, ticket.item).click();
      await expect(page).toHaveURL(new RegExp(`${data.path}/expenses/${id}$`));
      await expect(item).toHaveCount(0);
      await expect(page.getByText(ticket.item, { exact: true })).toHaveCount(0);
      release();
      await expect(page.getByRole('alert')).toBeVisible();
      if (!unavailable) await expect(page.getByRole('alert')).toContainText('找不到這筆資料。');
      await expect(item).toHaveCount(0);
      await expect(page.getByText(ticket.item, { exact: true })).toHaveCount(0);
    } finally {
      release();
    }
  });
}

test('loading more shared expenses after removal clears the open ledger', async ({
  page,
  world,
  browserName,
}) => {
  const data = await prepareTrip(page, world);
  await Promise.all(
    Array.from({ length: 21 }, (_, index) =>
      writeExpense(world, data, { ...ticket, item: `共享車票 ${index}` }, null),
    ),
  );
  const { shareId } = await seedShare(world, data.trip, data.collaborator);
  await login(page, world, '乙');
  await page.goto(data.path);
  const nextPage = page.getByRole('button', { name: '載入更多', exact: true });
  await expect(nextPage).toBeVisible();
  await expect(page.getByRole('link', { name: /共享車票/ })).toHaveCount(20);

  expect(
    (
      await world.api.delete(`${data.apiPath}/shares/${shareId}`, {
        headers: {
          cookie: world.users.get('甲')!.cookie,
          origin: world.get<string>('webOrigin'),
          'X-Operation-Id': randomUUID(),
        },
      })
    ).status(),
  ).toBe(204);
  await nextPage.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '找不到這趟旅行' })).toBeFocused();
  await expect(page.getByRole('link', { name: /共享車票/ })).toHaveCount(0);
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(page.getByRole('link', { name: '返回旅行清單' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/trips');
});

test('personal analysis explains missing companion linkage and still shows group spending', async ({
  page,
  world,
}) => {
  const data = await prepareTrip(page, world);
  await writeExpense(world, data, ticket, null);
  await seedShare(world, data.trip, data.collaborator);
  await login(page, world, '乙');
  await page.goto(`${data.path}/analysis`);

  await expect(page.getByText('連結同行者後，就能查看個人花費。')).toBeVisible();
  await expect(page.getByRole('region', { name: '個人花費' }).locator('output')).toHaveCount(0);
  await expect(page.getByRole('region', { name: '團體花費' }).locator('output')).toContainText(
    '600',
  );
});

test('an owner cannot confirm their own lost deletion using another member’s deletion', async ({
  page,
  world,
}) => {
  const data = await prepareTrip(page, world);
  const id = await writeExpense(world, data, ticket, null);
  await seedShare(world, data.trip, data.collaborator);
  await login(page, world, '甲');
  const url = `${data.apiPath}/expenses/${id}`;
  await page.goto(`${data.path}/expenses/${id}`);

  const ownerOperations: string[] = [];
  const receiptReads: string[] = [];
  await page.route('**/api/sharing-operations/*', async (route) => {
    receiptReads.push(new URL(route.request().url()).pathname.split('/').at(-1)!);
    await route.continue();
  });
  await page.route(`**${url}`, async (route) => {
    if (route.request().method() !== 'DELETE') return route.continue();

    ownerOperations.push(route.request().headers()['x-operation-id']!);
    const other = await world.api.delete(url, {
      headers: {
        cookie: data.collaborator.cookie,
        origin: world.get<string>('webOrigin'),
        'X-Operation-Id': randomUUID(),
        'X-Expected-Expense-Revision': '0',
      },
    });
    expect(other.status()).toBe(204);
    await route.abort('failed');
  });

  await page.getByRole('button', { name: '刪除支出', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '確認刪除', exact: true }).click();
  await expect(dialog.getByText(/刪除結果尚未確認/)).toBeVisible();
  expect(ownerOperations).toHaveLength(1);
  const recheck = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/sharing-operations/${ownerOperations[0]}`,
  );
  await dialog.getByRole('button', { name: '重新查證', exact: true }).click();
  expect((await recheck).status()).toBe(404);
  await expect(dialog.getByRole('button', { name: '重新查證', exact: true })).toBeEnabled();
  await expect(dialog.getByText(/刪除結果尚未確認/)).toBeVisible();
  expect(ownerOperations).toHaveLength(1);
  expect(receiptReads).toEqual([ownerOperations[0], ownerOperations[0]]);
  expect((await callApi(world, 'GET', url)).status()).toBe(404);
});
