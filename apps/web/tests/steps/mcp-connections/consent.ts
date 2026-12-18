import type { Page, Request, Response } from '@playwright/test';
import { Given, When, Then, expect, type LedgerWorld } from '../../support/fixtures.js';
import { login, mockGoogle } from '../../support/browser.js';
import {
  checkConnectionFocus,
  captureConsentCallback,
  controlConnectionResponse,
} from '../../support/mcp-connections.js';
import {
  advance,
  flow,
  list,
  origin,
  scopes,
  remember,
  unchanged,
  type Flow,
} from '../../../../api/tests/support/claude.js';
import { SESSION_COOKIE } from '../../../../api/tests/support/seed.js';

function view(world: LedgerWorld) {
  return world.get<{
    url: string;
    path: string;
    request: Flow;
    callbacks: URLSearchParams[];
    writes: Request[];
    reads: Response[];
  }>('view');
}

const approve = (page: Page) => page.getByRole('button', { name: '同意並連接' });
const deny = (page: Page) => page.getByRole('button', { name: '拒絕' });

async function start(page: Page, world: LedgerWorld, anonymous = false) {
  const request = await flow(world);
  if (anonymous) await mockGoogle(page, world, 'Alice');
  else await login(page, world, 'Alice');
  const response = await page.request.get(request.authorize.href, { maxRedirects: 0 });
  expect([302, 303]).toContain(response.status());
  const url = new URL(response.headers().location!, origin(world));
  expect(url.origin + url.pathname).toBe(origin(world) + '/connections/consent');
  const id = url.searchParams.get('requestId');
  expect(id).toBeTruthy();
  const path = '/api/mcp/consent/' + encodeURIComponent(id!);
  const callbacks = await captureConsentCallback(page);
  const writes: Request[] = [];
  const reads: Response[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST' && new URL(r.url()).pathname.startsWith('/api/mcp/consent/'))
      writes.push(r);
  });
  page.on('response', (r) => {
    if (r.url() === origin(world) + path && r.request().method() === 'GET') reads.push(r);
  });
  world.set('view', { url: url.href, path, request, callbacks, writes, reads });
}

Given('旅伴從有效的 Claude 請求進入 Google 登入', async ({ page, world }) => {
  await start(page, world, true);
  await page.goto(view(world).url);
  await expect(page.getByRole('button', { name: '使用 Google 帳號登入' })).toBeVisible();
  expect((await page.context().cookies()).some((c) => c.name === SESSION_COOKIE)).toBe(false);
  await expect(approve(page)).toHaveCount(0);
  await expect(deny(page)).toHaveCount(0);
});

When('旅伴完成此旅帳登入', async ({ page, world }) => {
  await page.getByRole('button', { name: '使用 Google 帳號登入' }).click();
  await expect(page).toHaveURL(view(world).url);
  await expect(approve(page)).toBeEnabled();
});

async function ready(page: Page, world: LedgerWorld) {
  await expect(page).toHaveURL(view(world).url);
  const title = page.getByRole('heading', { name: '確認連接 Claude' });
  await expect(title).toBeFocused();
  await expect(title).toHaveCSS('outline-style', 'none');
  const response = view(world).reads.at(-1)!;
  expect(response.status()).toBe(200);
  const { id, name } = world.users.get('Alice')!;
  const body = await response.json();
  expect({ ...body, scopes: body.scopes.sort() }).toEqual({
    account: { id, name },
    service: 'claude',
    scopes,
  });
  await expect(page.getByText(/Alice/).first()).toBeVisible();
  await expect(page.getByText(/旅行.*同行者.*本人應付/)).toBeVisible();
  await expect(page.getByText(/新增單筆支出/)).toBeVisible();
  for (const button of [approve(page), deny(page)]) {
    await expect(button).toBeEnabled();
    await expect(button).toHaveCSS('justify-content', 'center');
  }
  const allow = await approve(page).boundingBox();
  const reject = await deny(page).boundingBox();
  if (!allow || !reject) throw new Error('Missing consent buttons');
  expect(allow.width).toBeCloseTo(reject.width);
  if (process.env.MCP_TEST_DESKTOP === '1') {
    expect(allow.y).toBe(reject.y);
    expect(allow.x + allow.width).toBeLessThan(reject.x);
  } else {
    expect(allow.x).toBe(reject.x);
    expect(allow.y + allow.height).toBeLessThan(reject.y);
  }
  expect(view(world).writes).toHaveLength(0);
  expect(await list(world)).toEqual([]);
}

Then('原授權頁顯示已登入帳號與 Claude 讀寫權限', async ({ page, world }) => {
  await ready(page, world);
  for (const [key, button] of [
    ['Tab', approve(page)],
    ['Tab', deny(page)],
    ['Shift+Tab', approve(page)],
  ] as const) {
    await page.keyboard.press(key);
    await checkConnectionFocus(button, true);
  }
});

async function opened(page: Page, world: LedgerWorld) {
  await start(page, world);
  await page.goto(view(world).url);
  await ready(page, world);
  await remember(world);
}

Given('旅伴已看見本人可操作的 Claude 授權頁', async ({ page, world }) => opened(page, world));

When('旅伴選擇 {string}', async ({ page, world }, name: string) => {
  const { path, writes, callbacks } = view(world);
  const gate = Promise.withResolvers<void>();
  await page.route(
    origin(world) + path,
    async (route) => {
      await gate.promise;
      await route.continue();
    },
    { times: 1 },
  );
  // A locator assertion waits for navigation, which is held at the POST.
  // Observe both original buttons in the outgoing document instead.
  let disabled = false;
  await page.exposeFunction('recordDisabledDecisions', () => {
    disabled = true;
  });
  const chosen = await page.getByRole('button', { name, exact: true }).elementHandle();
  const controls = await Promise.all([approve(page).elementHandle(), deny(page).elementHandle()]);
  await page.evaluate(
    ({ buttons, chosen }) => {
      const observer = new MutationObserver(() => {
        if (
          buttons.every(
            (button) => button.isConnected && button.matches(':disabled, [aria-disabled="true"]'),
          ) &&
          chosen.querySelector('[role="status"]') &&
          document.querySelectorAll('form [role="status"]').length === 1
        ) {
          observer.disconnect();
          void (
            window as Window & typeof globalThis & { recordDisabledDecisions: () => Promise<void> }
          ).recordDisabledDecisions();
        }
      });
      for (const button of buttons)
        observer.observe(button, {
          attributes: true,
          attributeFilter: ['disabled', 'aria-disabled'],
          childList: true,
        });
    },
    { buttons: controls, chosen },
  );
  const action = page.getByRole('button', { name, exact: true }).click({ noWaitAfter: true });
  try {
    await expect.poll(() => writes.length).toBe(1);
    await expect.poll(() => disabled).toBe(true);
  } finally {
    gate.resolve();
    await action;
  }
  await expect.poll(() => callbacks.length).toBe(1);
});

async function decision(world: LedgerWorld, value: string) {
  const { path, writes, callbacks, request } = view(world);
  expect(writes).toHaveLength(1);
  const post = writes[0]!;
  expect(post.url()).toBe(origin(world) + path);
  expect(await post.headerValue('origin')).toBe(origin(world));
  expect(await post.headerValue('content-type')).toContain('application/x-www-form-urlencoded');
  expect([...new URLSearchParams(post.postData() ?? '')]).toEqual([['decision', value]]);
  expect((await post.response())?.status()).toBe(303);
  expect(callbacks).toHaveLength(1);
  const params = callbacks[0]!;
  expect(params.get('state')).toBe(request.state);
  expect(await list(world)).toEqual([]);

  return params;
}

Then('此次同意只送出一次並返回原 Claude 授權流程', async ({ world }) => {
  const params = await decision(world, 'approve');
  expect(Boolean(params.get('code'))).toBe(true);
  expect(params.has('error')).toBe(false);
});

Then('此次拒絕返回原 Claude 授權流程而沒有新連線', async ({ world }) => {
  const params = await decision(world, 'deny');
  expect(params.get('error')).toBe('access_denied');
  expect(params.has('code')).toBe(false);
  await unchanged(world, true);
});

Given('原 Claude 授權請求 {string}', async ({ page, world }, kind: string) => {
  await opened(page, world);
  if (kind === '已過期') advance(world, 86400000);
  else await login(page, world, 'Bob');
  world.set('status', kind === '已過期' ? 409 : 404);
});

When('旅伴開啟原 Claude 授權頁', async ({ page, world }) => {
  await page.goto(view(world).url);
});

Then('旅帳顯示授權已失效並保留返回旅帳入口', async ({ page, world }) => {
  await expect(page.getByRole('heading', { name: /失效/ })).toBeFocused();
  expect(view(world).reads.at(-1)?.status()).toBe(world.get('status'));
  await expect(page.getByText(/回 Claude 重新開始/)).toBeVisible();
  await expect(page.getByRole('link', { name: /回.*旅帳/ })).toBeVisible();
  await expect(approve(page).or(deny(page))).toHaveCount(0);
  await expect(page.getByText(/Alice/)).toHaveCount(0);
  expect(view(world).writes).toHaveLength(0);
  expect(view(world).callbacks).toHaveLength(0);
  expect(new URL(page.url()).origin).toBe(origin(world));
});

Given('Claude 授權頁顯示暫時無法載入', async ({ page, world }) => {
  await start(page, world);
  await controlConnectionResponse(
    page,
    origin(world) + view(world).path,
    'GET',
    Promise.resolve('drop'),
  );
  await page.goto(view(world).url);
  await expect(page.getByText(/無法載入/)).toBeVisible();
  await expect(page.getByRole('button', { name: /重試/ })).toBeEnabled();
  await expect(approve(page).or(deny(page))).toHaveCount(0);
});

When('旅伴重試載入原 Claude 授權請求', async ({ page, world }) => {
  const read = page.waitForResponse(
    (r) => r.url() === origin(world) + view(world).path && r.request().method() === 'GET',
  );
  await page.getByRole('button', { name: /重試/ }).click();
  expect((await read).status()).toBe(200);
});
