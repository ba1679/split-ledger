import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { callApi, seedExpense } from '../../../../api/tests/support/seed.js';
import {
  seedPendingInvitation,
  seedShare,
  seedUnlinkedClaim,
} from '../../../../api/tests/support/sharing/share-fixture.js';
import { snapshotSplittingSources } from '../../../../api/tests/support/splitting/expense-fixture.js';
import type { LedgerWorld } from '../../../../api/tests/support/world.js';
import { Given, When, Then, expect } from '../../support/fixtures.js';
import { login, mockGoogle } from '../../support/browser.js';
import { expenseLink } from '../../support/expense-helpers.js';
import {
  prepareTrip,
  ticket,
  writeExpense,
  type SharedLedger,
} from '../../support/splitting/shared-ledger-fixture.js';

const ledger = (world: LedgerWorld) => world.get<SharedLedger>('shared-ledger:trip');
const invitationPath = (token: string) => '/invite#' + new URLSearchParams({ token });
const invite = (world: LedgerWorld) =>
  world.get<{ id: string; token: string }>('share-browser:invite');
const accept = (page: Page) => page.getByRole('button', { name: '接受邀請', exact: true });
const switchAccount = (page: Page) =>
  page.getByRole('button', { name: '切換 Google 帳號', exact: true });
const saveExpense = (page: Page) => page.getByRole('button', { name: '儲存支出', exact: true });
const item = (page: Page) => page.getByLabel('支出項目', { exact: true });
const dialog = (page: Page) => page.getByRole('dialog');

async function prepareInvite(page: Page, world: LedgerWorld) {
  const data = await prepareTrip(page, world);
  const invitation = await seedPendingInvitation(world, data.trip, data.collaborator);
  world.set('share-browser:invite', invitation);

  return { ...data, invitation };
}

async function openSharing(page: Page, world: LedgerWorld) {
  await login(page, world, '甲');
  await page.goto(ledger(world).path + '/members');
  const link = page.getByRole('link', { name: '共享與邀請', exact: true });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${ledger(world).path}/sharing$`));
}

async function share(page: Page, world: LedgerWorld, ticketOwner?: '甲' | '乙') {
  const data = await prepareTrip(page, world);
  let expenseId: string | undefined;
  if (ticketOwner === '甲') expenseId = await writeExpense(world, data, ticket, null);
  const shared = await seedShare(world, data.trip, data.collaborator);
  if (ticketOwner === '乙') expenseId = await writeExpense(world, data, ticket, null, '乙');
  world.set('share-browser:share', shared.shareId);
  world.set('share-browser:expense', expenseId);

  return { ...data, expenseId, shareId: shared.shareId };
}

Given('甲在日本旅行的共享與邀請頁填好乙的 Google 電郵', async ({ page, world }) => {
  const { collaborator } = await prepareTrip(page, world);
  await openSharing(page, world);
  await page.getByLabel('Google 電子郵件', { exact: true }).fill(collaborator.email);
});

When('甲建立該邀請', async ({ page }) => {
  await page.getByRole('button', { name: '建立邀請', exact: true }).click();
});

Then('頁面顯示待接受與可複製的本次邀請連結', async ({ browserName, page, world }) => {
  const { trip, collaborator } = ledger(world);
  await expect(page.getByText('待接受', { exact: true })).toBeVisible();
  // WebKit cannot grant clipboard permissions in Playwright. Observe its native write
  // during the click without attempting a separate, untrusted clipboard read.
  const copied =
    browserName === 'webkit'
      ? await page.evaluateHandle(() => {
          const result = { text: '' };
          const writeText = navigator.clipboard.writeText.bind(navigator.clipboard);
          navigator.clipboard.writeText = async (text) => {
            await writeText(text);
            result.text = text;
          };

          return result;
        })
      : null;
  if (!copied) await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: '複製本次連結', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: '已複製邀請連結。' })).toBeVisible();
  const href = new URL(
    copied
      ? await copied.evaluate(({ text }) => text)
      : await page.evaluate(() => navigator.clipboard.readText()),
  );
  expect(href.origin).toBe(world.get('webOrigin'));
  expect(href.search).toBe('');
  const token = new URLSearchParams(href.hash.slice(1)).get('token');
  expect(token).toMatch(/^[\w-]{32,}$/);
  const response = await callApi(world, 'POST', '/api/invitations/preview', { token }, '乙');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ tripId: trip.id, tripName: trip.name, state: 'pending' });
  expect(
    (
      await world.db.query(
        'SELECT invited_email,accepted_at,revoked_at FROM trip_invitations WHERE trip_id=$1',
        [trip.id],
      )
    ).rows,
  ).toEqual([{ invited_email: collaborator.email, accepted_at: null, revoked_at: null }]);
});

Given('甲在日本旅行的共享與邀請頁開啟原邀請的撤回確認', async ({ page, world }) => {
  const data = await prepareInvite(page, world);
  await writeExpense(world, data, ticket, null);
  world.set('share-browser:before', await snapshotSplittingSources(world, data.trip.id));
  await openSharing(page, world);
  await page.getByRole('button', { name: '撤回邀請', exact: true }).click();
  await expect(dialog(page)).toBeVisible();
});

When('甲確認撤回', async ({ page }) => {
  await dialog(page).getByRole('button', { name: '撤回邀請', exact: true }).click();
});

Then('原邀請離開待接受清單且連結失效', async ({ page, world }) => {
  await expect(page.getByRole('button', { name: '撤回邀請', exact: true })).toHaveCount(0);
  const response = await callApi(
    world,
    'POST',
    '/api/invitations/preview',
    { token: invite(world).token },
    '乙',
  );
  expect(response.status()).toBe(409);
  expect(await response.json()).toMatchObject({ code: 'INVITATION_UNAVAILABLE' });
  expect(
    (
      await world.db.query('SELECT revoked_at FROM trip_invitations WHERE id=$1', [
        invite(world).id,
      ])
    ).rows,
  ).toEqual([{ revoked_at: expect.any(Date) }]);
  expect(await snapshotSplittingSources(world, ledger(world).trip.id)).toEqual(
    world.get('share-browser:before'),
  );
});

Given('甲從日本旅行的共享與邀請頁開啟移除乙的確認', async ({ page, world }) => {
  const data = await share(page, world, '乙');
  world.set('share-browser:before', await snapshotSplittingSources(world, data.trip.id));
  await openSharing(page, world);
  await page.getByRole('button', { name: /^移除/ }).click();
  await expect(dialog(page)).toBeVisible();
});

When('甲確認移除乙', async ({ page, world }) => {
  const path = ledger(world).apiPath + '/shares/' + world.get<string>('share-browser:share');
  const [response] = await Promise.all([
    page.waitForResponse(
      (reply) => reply.request().method() === 'DELETE' && new URL(reply.url()).pathname === path,
    ),
    dialog(page).getByRole('button', { name: '移除成員', exact: true }).click(),
  ]);
  expect(response.status()).toBe(204);
  world.set('share-browser:remove-operation', response.request().headers()['x-operation-id']);
});

Then('乙失去旅行存取且原帳務保留', async ({ page, world }) => {
  const { apiPath, trip } = ledger(world);
  await expect(page.getByRole('button', { name: /^移除/ })).toHaveCount(0);
  expect((await callApi(world, 'GET', apiPath, undefined, '乙')).status()).toBe(404);
  const operationId = world.get<string>('share-browser:remove-operation');
  const result = await callApi(world, 'GET', '/api/sharing-operations/' + operationId);
  expect(result.status()).toBe(200);
  expect(await result.json()).toMatchObject({
    operationId,
    kind: 'end_share',
    resourceId: world.get('share-browser:share'),
  });
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('share-browser:before'));
});

Given('日本旅行的原邀請在乙登入後顯示可接受', async ({ page, world }) => {
  const { invitation } = await prepareInvite(page, world);
  await login(page, world, '乙');
  await page.goto(invitationPath(invitation.token));
  await expect(accept(page)).toBeVisible();
});

When('乙接受邀請', async ({ page }) => {
  await accept(page).click();
});

Then('乙進入日本旅行且可從旅行清單辨識共享旅行', async ({ page, world }) => {
  const { path, trip } = ledger(world);
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await expect(page.getByRole('heading', { name: trip.name, exact: true })).toBeVisible();
  await page.getByRole('link', { name: '我的旅行', exact: true }).filter({ visible: true }).click();
  const card = page.getByRole('article').filter({ hasText: trip.name });
  await expect(card.getByText('共享旅行', { exact: true })).toBeVisible();
  await expect(card.getByRole('button')).toHaveCount(0);
});

Given('日本旅行有一份給乙的有效邀請且丙已登入', async ({ page, world }) => {
  const data = await prepareInvite(page, world);
  await writeExpense(world, data, ticket, null);
  await login(page, world, '丙');
});

When('丙開啟邀請連結', async ({ page, world }) => {
  const preview = page
    .waitForResponse((reply) => new URL(reply.url()).pathname === '/api/invitations/preview')
    .catch(() => null);
  await page.goto(invitationPath(invite(world).token));
  await expect(switchAccount(page)).toBeVisible();
  const response = await preview;
  expect(response?.status()).toBe(404);
  expect(await response!.json()).toEqual({ code: 'NOT_FOUND', message: '找不到這筆資料。' });
});

Then('畫面只允許切換 Google 帳號且不顯示日本旅行資料', async ({ page, world }) => {
  await expect(switchAccount(page)).toBeVisible();
  await expect(accept(page)).toHaveCount(0);
  const { trip, collaborator } = ledger(world);
  for (const value of [trip.name, collaborator.email, ticket.item])
    await expect(page.locator('main')).not.toContainText(value);
});

Given('訪客開啟有效邀請且下一次 Google 登入使用指定帳號', async ({ page, world }) => {
  const { invitation } = await prepareInvite(page, world);
  await mockGoogle(page, world, '乙');
  await page.goto(invitationPath(invitation.token));
  await expect(
    page.getByRole('button', { name: '使用 Google 帳號登入', exact: true }),
  ).toBeVisible();
});

When('訪客從原邀請登入', async ({ page, world }) => {
  const [start, callback] = await Promise.all([
    page.waitForRequest(
      (candidate) => new URL(candidate.url()).pathname === '/api/auth/sign-in/social',
    ),
    page.waitForRequest(
      (candidate) => new URL(candidate.url()).pathname === '/api/auth/callback/google',
    ),
    page.getByRole('button', { name: '使用 Google 帳號登入', exact: true }).click(),
  ]);
  world.set('share-browser:oauth', start.postDataJSON());
  world.set('share-browser:callback', callback.url());
});
Then('畫面可接受原邀請且 token 未送到 OAuth callback', async ({ page, world }) => {
  await expect(accept(page)).toBeVisible();
  const { callbackURL, errorCallbackURL } = world.get<{
    callbackURL: string;
    errorCallbackURL: string;
  }>('share-browser:oauth');
  for (const raw of [callbackURL, errorCallbackURL]) {
    const url = new URL(raw);
    expect(url.origin).toBe(world.get('webOrigin'));
    expect(url.pathname).toBe('/invite');
    expect(url.hash).toBe('');
    expect(raw).not.toContain(invite(world).token);
  }
  const callback = new URL(world.get<string>('share-browser:callback'));
  expect(callback.origin).toBe(world.get('webOrigin'));
  expect(callback.href).not.toContain(invite(world).token);
  expect(page.url()).not.toContain(invite(world).token);
  await expect(
    page.getByRole('heading', { name: ledger(world).trip.name, exact: true }),
  ).toBeVisible();
});

Given('未連結的乙已從日本旅行的帳本進入同行者並選取小美', async ({ page, world }) => {
  const data = await share(page, world);
  await login(page, world, '乙');
  await page.goto(data.path);
  const link = page.getByRole('link', { name: '認領同行者', exact: true });
  await expect(link).toBeVisible();
  await link.click();
  await page.getByRole('radio', { name: '小美', exact: true }).check();
});

When('乙送出認領', async ({ page }) => {
  await page.getByRole('button', { name: '確認連結', exact: true }).click();
});

Then('原同行者立即連結並顯示乙的 Google 姓名', async ({ page, world }) => {
  await expect(page.getByText('已連結同行者 乙', { exact: true })).toBeVisible();
  const { apiPath, companionId } = ledger(world);
  const current = await callApi(world, 'GET', apiPath, undefined, '乙');
  expect(await current.json()).toMatchObject({ access: { linkedMemberId: companionId } });
  const member = await callApi(world, 'GET', apiPath + '/members/' + companionId, undefined, '乙');
  expect(await member.json()).toMatchObject({ id: companionId, name: '乙' });
});

Given('甲在日本旅行的共享頁看見乙認領小美的待審申請', async ({ page, world }) => {
  const data = await share(page, world, '甲');
  await seedUnlinkedClaim(world, data.trip, data.shareId, data.companionId, 'pending');
  world.set('share-browser:before', await snapshotSplittingSources(world, data.trip.id));
  await openSharing(page, world);
  await expect(page.getByRole('button', { name: '核准', exact: true })).toBeVisible();
});

When('甲核准乙的認領', async ({ page }) => {
  await page.getByRole('button', { name: '核准', exact: true }).click();
});

Then('乙的已連結身分是原小美且歷史份額未修改', async ({ page, world }) => {
  const { apiPath, trip, companionId } = ledger(world);
  await expect(page.getByRole('button', { name: '核准', exact: true })).toHaveCount(0);
  const current = await callApi(world, 'GET', apiPath, undefined, '乙');
  expect(await current.json()).toMatchObject({ access: { linkedMemberId: companionId } });
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('share-browser:before'));
});

Given('乙從日本旅行的同行者頁開啟退出確認', async ({ page, world }) => {
  const data = await share(page, world, '甲');
  world.set('share-browser:before', await snapshotSplittingSources(world, data.trip.id));
  await login(page, world, '乙');
  await page.goto(data.path + '/members');
  await page.getByRole('button', { name: '退出共享', exact: true }).click();
  await expect(dialog(page)).toBeVisible();
});

When('乙確認退出', async ({ page, world }) => {
  const path = ledger(world).apiPath + '/leave';
  const [response] = await Promise.all([
    page.waitForResponse(
      (reply) => reply.request().method() === 'POST' && new URL(reply.url()).pathname === path,
    ),
    dialog(page).getByRole('button', { name: '退出共享', exact: true }).click(),
  ]);
  expect(response.status()).toBe(204);
  const { operationId } = response.request().postDataJSON();
  const receipt = await callApi(
    world,
    'GET',
    '/api/sharing-operations/' + operationId,
    undefined,
    '乙',
  );
  expect(receipt.status()).toBe(200);
  expect(await receipt.json()).toMatchObject({ operationId, kind: 'end_share' });
});

Then('乙回到旅行清單且日本旅行舊連結無法查看帳務', async ({ page, world }) => {
  const { path, trip } = ledger(world);
  await expect(page).toHaveURL(/\/trips$/);
  await expect(page.getByRole('link').filter({ hasText: trip.name })).toHaveCount(0);
  await page.goto(path);
  await expect(page.getByRole('alert')).toContainText('找不到這筆資料。');
  await expect(page.locator('main')).not.toContainText(ticket.item);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('share-browser:before'));
  await expect(page.getByRole('heading', { name: trip.name })).toHaveCount(0);
});

Given('乙有日本旅行的共享權限且車票由甲建立', async ({ page, world }) => {
  const data = await share(page, world, '甲');
  await login(page, world, '乙');
  await page.goto(data.path);
});

When('乙在帳本開啟甲的車票', async ({ page }) => {
  await expenseLink(page, ticket.item).click();
});

Then('原付款分攤可讀且能編修並刪除車票', async ({ page, world }) => {
  await expect(page.getByText('甲 付款', { exact: true })).toBeVisible();
  const shares = page.getByRole('list', { name: '支出分攤', exact: true });
  await expect(shares.getByText('JPY 300', { exact: true })).toHaveCount(2);
  const { apiPath, path } = ledger(world);
  const expenseId = world.get<string>('share-browser:expense');
  const api = `${apiPath}/expenses/${expenseId}`;
  const details = `${path}/expenses/${expenseId}`;
  await item(page).fill('乙更新舊車票');
  const [saved] = await Promise.all([
    page.waitForResponse(
      (reply) => reply.request().method() === 'PATCH' && new URL(reply.url()).pathname === api,
    ),
    saveExpense(page).click(),
  ]);
  expect(saved.status()).toBe(200);
  expect(await saved.json()).toMatchObject({
    id: expenseId,
    item: '乙更新舊車票',
    creatorAccountId: world.users.get('甲')!.id,
    revision: '1',
  });

  await expect(page).toHaveURL(path);
  await page.goto(details);
  await expect(item(page)).toHaveValue('乙更新舊車票');
  const changed = await world.api.patch(api, {
    headers: {
      cookie: world.users.get('甲')!.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': randomUUID(),
      'X-Expected-Expense-Revision': '1',
    },
    data: { item: '甲已再更新' },
  });
  expect(changed.status()).toBe(200);

  const remove = page.getByRole('button', { name: '刪除支出', exact: true });
  const confirm = dialog(page).getByRole('button', { name: '確認刪除', exact: true });
  const waitForDelete = () =>
    page.waitForResponse(
      (reply) => reply.request().method() === 'DELETE' && new URL(reply.url()).pathname === api,
    );
  await remove.click();
  const [stale] = await Promise.all([waitForDelete(), confirm.click()]);
  expect(stale.status()).toBe(409);
  await expect(dialog(page)).toHaveCount(0);
  await page.getByRole('button', { name: '重新讀取支出', exact: true }).click();
  await expect(item(page)).toHaveValue('甲已再更新');

  const detailReadMethods: string[] = [];
  await page.route(`**${api}`, async (route) => {
    detailReadMethods.push(route.request().method());
    await route.continue();
  });
  await remove.click();
  const [deleted] = await Promise.all([waitForDelete(), confirm.click()]);
  expect(deleted.status()).toBe(204);
  await expect(page.getByRole('status').filter({ hasText: '支出已刪除' })).toBeVisible();
  await expect(page).toHaveURL(path);
  expect(detailReadMethods).toEqual(['DELETE']);
  expect((await callApi(world, 'GET', api)).status()).toBe(404);
});

async function ownEdit(page: Page, world: LedgerWorld) {
  const data = await share(page, world, '乙');
  await login(page, world, '乙');
  await page.goto(`${data.path}/expenses/${data.expenseId}`);
  await item(page).fill('車票草稿');

  return data;
}

Given('乙已開啟自己建立的車票並填入草稿且甲已另行修改支出', async ({ page, world }) => {
  const { apiPath, expenseId } = await ownEdit(page, world);
  const response = await world.api.patch(`${apiPath}/expenses/${expenseId}`, {
    headers: {
      cookie: world.users.get('甲')!.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': randomUUID(),
      'X-Expected-Expense-Revision': '0',
    },
    data: { item: '甲已更新' },
  });
  expect(response.status()).toBe(200);
});

When('乙保存原版本的草稿', async ({ page, world }) => {
  const path = ledger(world).apiPath + '/expenses/' + world.get<string>('share-browser:expense');
  const [response] = await Promise.all([
    page.waitForResponse(
      (reply) => reply.request().method() === 'PATCH' && new URL(reply.url()).pathname === path,
    ),
    saveExpense(page).click(),
  ]);
  expect(response.request().headers()['x-expected-expense-revision']).toBe('0');
  expect(response.status()).toBe(409);
  expect(await response.json()).toMatchObject({ code: 'EXPENSE_REVISION_CONFLICT' });
});

Then('畫面保留草稿並提供重新讀取目前版本', async ({ page, world }) => {
  await expect(item(page)).toHaveValue('車票草稿');
  await expect(page.getByRole('button', { name: '重新讀取支出', exact: true })).toBeVisible();
  const { trip } = ledger(world);
  expect((await snapshotSplittingSources(world, trip.id)).expenses).toEqual([
    expect.objectContaining({ item: '甲已更新', revision: '1' }),
  ]);
});

Given('乙編輯自己的車票且瀏覽器會遺失保存回應', async ({ page, world }) => {
  const { apiPath, expenseId } = await ownEdit(page, world);
  await page.route(`**${apiPath}/expenses/${expenseId}`, async (route) => {
    if (route.request().method() !== 'PATCH') return route.continue();
    const id = route.request().headers()['x-operation-id'];
    expect(id).toBeTruthy();
    const attempts = world.state.has('share-browser:patches')
      ? world.get<string[]>('share-browser:patches')
      : [];
    attempts.push(id!);
    world.set('share-browser:patches', attempts);
    world.set('share-browser:write', id);
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    await route.abort('failed');
  });
});

When('乙提交車票編輯', async ({ page, world }) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (reply) =>
        reply.request().method() === 'GET' &&
        new URL(reply.url()).pathname.startsWith('/api/sharing-operations/'),
    ),
    saveExpense(page).click(),
  ]);
  expect(response.status()).toBe(200);
  world.set('share-browser:verification', await response.json());
});

Then('介面依原操作收據查證且只保存一次', async ({ page, world }) => {
  const { path, trip } = ledger(world);
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  const operationId = world.get<string>('share-browser:write');
  expect(world.get('share-browser:patches')).toEqual([operationId]);
  expect(world.get('share-browser:verification')).toMatchObject({
    operationId,
    kind: 'update_expense',
    resourceId: world.get('share-browser:expense'),
  });
  const sources = await snapshotSplittingSources(world, trip.id);
  expect(sources.expenses).toEqual([expect.objectContaining({ item: '車票草稿', revision: '1' })]);
  expect(
    (
      await world.db.query(
        "SELECT operation_id FROM shared_operation_receipts WHERE trip_id=$1 AND kind='update_expense'",
        [trip.id],
      )
    ).rows,
  ).toEqual([{ operation_id: world.get('share-browser:write') }]);
});

Given('乙開啟日本旅行新增支出且交通已有支出但餐飲只用於其他旅行', async ({ page, world }) => {
  const data = await prepareTrip(page, world);
  await seedExpense(world, {
    tripName: '日本旅行',
    categoryName: '交通',
    item: '舊車票',
    amount: '100',
  });
  await seedExpense(world, {
    tripName: '台南旅行',
    categoryName: '餐飲',
    item: '私有午餐',
    amount: '100',
  });
  await seedShare(world, data.trip, data.collaborator);
  await login(page, world, '乙');
  await page.goto(data.path + '/expenses/new');
});

When('乙展開現有分類選擇器', async ({ page }) => {
  await page.getByRole('combobox', { name: /^分類(?:選填)?$/ }).click();
});

Then('可見交通與未分類且不顯示其他旅行的餐飲', async ({ page }) => {
  await expect(page.getByRole('option', { name: '交通', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: '未分類', exact: true })).toBeVisible();
  await expect(page.getByRole('option', { name: '餐飲', exact: true })).toHaveCount(0);
});
