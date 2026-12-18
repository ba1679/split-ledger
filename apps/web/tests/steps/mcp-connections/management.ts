import type { Page, Request } from '@playwright/test';
import { Given, When, Then, expect, type LedgerWorld } from '../../support/fixtures.js';
import { login } from '../../support/browser.js';
import { checkConnectionFocus, controlConnectionResponse } from '../../support/mcp-connections.js';
import {
  accountsSnapshot,
  authorize,
  connections,
  cookie,
  detail,
  list,
  origin,
  original,
  scopes,
  state,
  verifyAccess,
} from '../../../../api/tests/support/claude.js';

const settings = (page: Page) => page.getByRole('dialog', { name: '全站設定' });
const entry = (page: Page) => settings(page).getByRole('button', { name: '已連接的服務' });
const revoke = (page: Page) => page.getByRole('button', { name: '撤銷連線', exact: true });
const dialog = (page: Page) => page.getByRole('dialog', { name: /撤銷 Claude/ });
const keep = (page: Page) => dialog(page).getByRole('button', { name: '保留連線' });
const confirm = (page: Page) => dialog(page).getByRole('button', { name: '撤銷連線' });
const path = (world: LedgerWorld) => connections + '/' + state(world).id;
const log = (world: LedgerWorld) => world.get<Request[]>('log');
const writes = (world: LedgerWorld) =>
  log(world)
    .filter((r) => r.method() !== 'GET')
    .map((r) => [r.method(), r.url()]);

async function prepare(page: Page, world: LedgerWorld, empty = false) {
  const alice = await original(world);
  const bob = await authorize(world, 'Bob');
  expect(alice.id).not.toBe(bob.id);
  if (empty) {
    const res = await world.api.delete(path(world), {
      headers: { cookie: cookie(world), origin: origin(world) },
    });
    expect(res.status()).toBe(200);
    expect(await list(world)).toEqual([]);
  }
  await login(page, world, 'Alice');
  world.set('log', []);
  page.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith(connections)) log(world).push(r);
  });
  await page.goto('/');
  await page.getByRole('button', { name: '全站設定' }).click();
  await expect(settings(page)).toBeVisible();
}

Given('旅伴的全站設定已開啟且本人有可用的 Claude 連線', async ({ page, world }) =>
  prepare(page, world),
);

Given('旅伴的全站設定已開啟且連線清單暫時無法載入', async ({ page, world }) => {
  await prepare(page, world);
  const gate = Promise.withResolvers<'drop' | 'forward'>();
  world.set('release', () => gate.resolve('drop'));
  await controlConnectionResponse(page, connections, 'GET', gate.promise);
});

Given('旅伴的全站設定已開啟且本人沒有可用連線', async ({ page, world }) =>
  prepare(page, world, true),
);

async function enter(page: Page, world: LedgerWorld) {
  await expect(settings(page)).toHaveText(/語系[\s\S]*已連接的服務[\s\S]*登出/);
  const read = page.waitForRequest(
    (r) => r.url() === origin(world) + connections && r.method() === 'GET',
  );
  await entry(page).click();
  world.set('read', await read);
}

When('旅伴開啟 {string}', async ({ page, world }, name: string) => {
  expect(name).toBe('已連接的服務');
  await enter(page, world);
});

async function loaded(world: LedgerWorld) {
  const res = await world.get<Request>('read').response();
  expect(res?.status()).toBe(200);
  expect(await res!.headerValue('cache-control')).toContain('no-store');
  expect(await res!.json()).toEqual({ connections: await list(world) });
}

async function active(page: Page, world: LedgerWorld) {
  await loaded(world);
  const title = page.getByRole('heading', { name: '已連接的服務' });
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS('outline-style', 'none');
  const current = await list(world);
  expect(current).toHaveLength(1);
  expect({ ...current[0], scopes: current[0]!.scopes.sort() }).toEqual({
    id: state(world).id,
    service: 'claude',
    scopes,
  });
  await expect(page.getByText('Claude', { exact: true })).toBeVisible();
  await expect(page.getByText('已連接', { exact: true })).toBeVisible();
  await expect(page.getByText(/旅行.*本人應付.*新增.*支出/)).toBeVisible();
  await expect(page.getByText(/Bob/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: /返回/ })).toBeVisible();
  await expect(revoke(page)).toBeEnabled();
}

Then('連線管理頁聚焦標題並顯示目前 Claude 狀態與權限', async ({ page, world }) =>
  active(page, world),
);

Then('連線管理頁顯示載入失敗與重試入口', async ({ page, world }) => {
  try {
    await expect(page.getByText(/載入中/)).toBeVisible();
    await expect(page.getByText(/尚未連接服務|已撤銷/)).toHaveCount(0);
  } finally {
    world.get<() => void>('release')();
  }
  await expect(page.getByText(/無法載入|載入失敗/)).toBeVisible();
  await expect(page.getByRole('button', { name: /重試/ })).toBeEnabled();
  await expect(page.getByText(/尚未連接服務|已撤銷/)).toHaveCount(0);
  expect((await list(world)).map((c) => c.id)).toEqual([state(world).id]);
});

Then('連線管理頁顯示尚未連接服務', async ({ page, world }) => {
  await loaded(world);
  await expect(page.getByText('尚未連接服務')).toBeVisible();
  await expect(page.getByText('Claude', { exact: true })).toHaveCount(0);
  await expect(revoke(page)).toHaveCount(0);
  expect(writes(world)).toEqual([]);
});

async function managing(page: Page, world: LedgerWorld) {
  await prepare(page, world);
  await enter(page, world);
  await active(page, world);
}

Given('旅伴正在管理目前可用的 Claude 連線', async ({ page, world }) => managing(page, world));

async function openDialog(page: Page) {
  await revoke(page).click();
  await expect(dialog(page)).toBeVisible();
}

When('旅伴開啟撤銷 Claude 的確認視窗', async ({ page }) => openDialog(page));

Then('撤銷視窗說明影響並將焦點放在 {string}', async ({ page, world }, name: string) => {
  const modal = dialog(page);
  await expect(modal).toContainText(/Claude.*無法.*讀取.*新增.*支出.*保留/);
  await expect(modal.getByRole('button', { name })).toBeFocused();
  await expect(confirm(page)).toBeEnabled();
  for (const key of ['Shift+Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    await checkConnectionFocus(modal.locator(':focus'), true);
  }
  const background = page.getByRole('heading', { name: '已連接的服務', includeHidden: true });
  await background.focus();
  await expect(modal.locator(':focus')).toHaveCount(1);
  expect(writes(world)).toEqual([]);
});

async function modalReady(page: Page, world: LedgerWorld) {
  await managing(page, world);
  await openDialog(page);
  await expect(keep(page)).toBeFocused();
}

Given('撤銷 Claude 的確認視窗已開啟', async ({ page, world }) => modalReady(page, world));

When('旅伴以 {string} 取消撤銷', async ({ page, world }, method: string) => {
  world.set('keyboard', method === 'Escape');
  if (method === 'Escape') await page.keyboard.press('Escape');
  else if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await keep(page).tap();
  else await keep(page).click();
});

Then('撤銷視窗關閉且焦點返回原操作', async ({ page, world }) => {
  await expect(dialog(page)).toBeHidden();
  await checkConnectionFocus(revoke(page), world.get<boolean>('keyboard'));
  expect(writes(world)).toEqual([]);
  expect((await list(world)).map((c) => c.id)).toEqual([state(world).id]);
});

async function verify(world: LedgerWorld, enabled: boolean) {
  expect(await detail(world, state(world))).toEqual({
    id: state(world).id,
    state: enabled ? 'active' : 'revoked',
  });
  await verifyAccess(world, state(world), enabled);
  expect(await accountsSnapshot(world)).toEqual(world.get('claude:ledger'));
}

Then('原 Claude 連線仍可使用', async ({ world }) => verify(world, true));

async function lose(page: Page, world: LedgerWorld, committed: boolean) {
  await modalReady(page, world);
  world.set('lost', true);
  const endpoint = origin(world) + path(world);
  await controlConnectionResponse(page, path(world), 'GET', Promise.resolve('drop'));
  if (committed)
    await controlConnectionResponse(page, path(world), 'DELETE', Promise.resolve('drop'));
  else
    await page.route(
      endpoint,
      (route) => (route.request().method() === 'DELETE' ? route.abort('failed') : route.fallback()),
      { times: 1 },
    );
}

Given('撤銷視窗已開啟且本次撤銷回應與立即查證結果將遺失', async ({ page, world }) =>
  lose(page, world, true),
);

function onlyOriginal(world: LedgerWorld) {
  expect(writes(world)).toEqual([['DELETE', origin(world) + path(world)]]);
}

async function submit(page: Page, world: LedgerWorld) {
  const gate = Promise.withResolvers<'drop' | 'forward'>();
  if (!world.state.has('lost') && !world.state.has('reject'))
    await controlConnectionResponse(page, path(world), 'DELETE', gate.promise);
  await confirm(page).click();
  try {
    await expect.poll(() => writes(world).length).toBe(1);
    onlyOriginal(world);
    if (!world.state.has('lost') && !world.state.has('reject')) {
      await expect(confirm(page)).toBeDisabled();
      await expect(confirm(page).getByRole('status')).toBeVisible();
    }
  } finally {
    gate.resolve('forward');
  }
}

When('旅伴確認撤銷 Claude 連線', async ({ page, world }) => submit(page, world));

const recheck = (page: Page) =>
  page.getByRole('button', { name: /重新查證|再次確認|重新確認|再查/ });

async function pending(page: Page, world: LedgerWorld) {
  await expect(page.getByText(/待確認|尚未確認|無法確認/).first()).toBeVisible();
  await expect(recheck(page)).toBeEnabled();
  await expect(page.getByText(/已撤銷/)).toHaveCount(0);
  onlyOriginal(world);
  const reads = log(world).filter(
    (r) => r.method() === 'GET' && r.url() === origin(world) + path(world),
  );
  expect(reads).toHaveLength(1);
  expect(reads[0]!.failure()).toBeTruthy();
}

Then('連線管理頁保留原撤銷結果待確認', async ({ page, world }) => pending(page, world));

async function unresolved(page: Page, world: LedgerWorld, committed: boolean) {
  await lose(page, world, committed);
  await submit(page, world);
  await pending(page, world);
  expect(await detail(world, state(world))).toEqual({
    id: state(world).id,
    state: committed ? 'revoked' : 'active',
  });
}

Given('撤銷結果待確認且權威狀態顯示原連線已撤銷', async ({ page, world }) =>
  unresolved(page, world, true),
);

When('旅伴重新查證原 Claude 撤銷結果', async ({ page, world }) => {
  const response = page.waitForResponse(
    (r) => r.url() === origin(world) + path(world) && r.request().method() === 'GET',
  );
  await recheck(page).click();
  const result = await response;
  expect(result.status()).toBe(200);
  world.set('rechecked', await result.json());
  onlyOriginal(world);
});

Then('連線管理頁顯示原 Claude 連線已撤銷', async ({ page, world }) => {
  await expect(page.getByRole('heading', { name: /已撤銷/ })).toBeFocused();
  await expect(page.getByText(/重新連接|重新授權|重新取得/).first()).toBeVisible();
  await expect(page.getByText('未連接', { exact: true })).toBeVisible();
  onlyOriginal(world);
  const result = world.state.has('rechecked')
    ? world.get('rechecked')
    : await (await log(world)
        .find((r) => r.method() === 'DELETE')!
        .response())!.json();
  expect(result).toEqual({ id: state(world).id, state: 'revoked' });
  expect(await list(world)).toEqual([]);
});

Then('原 Claude 連線無法再使用且帳務紀錄一致', async ({ world }) => verify(world, false));

Given('撤銷結果待確認且權威狀態顯示原連線仍可用', async ({ page, world }) =>
  unresolved(page, world, false),
);

Then('旅伴可再次撤銷同一個原連線', async ({ page, world }) => {
  expect(world.get('rechecked')).toEqual({ id: state(world).id, state: 'active' });
  await expect(revoke(page)).toBeEnabled();
  await expect(page.getByText(/仍可使用|仍可用|仍已連接/)).toBeVisible();
  await expect(page.getByText(/已撤銷/)).toHaveCount(0);
  onlyOriginal(world);
});

Given('撤銷視窗已開啟且本次撤銷將被拒絕', async ({ page, world }) => {
  await modalReady(page, world);
  world.set('reject', true);
  await page.route(
    origin(world) + path(world),
    async (route) => {
      expect(route.request().method()).toBe('DELETE');
      const response = await route.fetch({
        headers: { ...route.request().headers(), origin: 'https://untrusted.invalid' },
        maxRedirects: 0,
      });
      try {
        expect(response.status()).toBe(403);
        expect((await response.json()).code).toBe('REQUEST_ORIGIN_REJECTED');
        await route.fulfill({ response });
      } finally {
        await response.dispose();
      }
    },
    { times: 1 },
  );
});

Then('撤銷視窗保留原因與針對原連線的重試操作', async ({ page, world }) => {
  await expect(dialog(page).getByRole('alert')).toHaveText(/無法|拒絕|失敗/);
  await expect(confirm(page)).toBeEnabled();
  await expect(keep(page)).toBeEnabled();
  await expect(page.getByText(/已撤銷|待確認/)).toHaveCount(0);
  onlyOriginal(world);
  expect(
    (
      await log(world)
        .find((r) => r.method() === 'DELETE')!
        .response()
    )?.status(),
  ).toBe(403);
});

When('旅伴從連線管理返回全站設定', async ({ page }) => {
  await page.getByRole('button', { name: /返回/ }).click();
});

Then('全站設定重新開啟並聚焦已連接的服務', async ({ page, world }) => {
  await expect(settings(page)).toBeVisible();
  await expect(entry(page)).toBeFocused();
  await expect(revoke(page)).toHaveCount(0);
  expect(writes(world)).toEqual([]);
});
