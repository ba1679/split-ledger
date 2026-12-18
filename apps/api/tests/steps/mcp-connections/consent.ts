import { request } from '@playwright/test';
import { Given, When, Then, expect } from '../../support/fixtures.js';
import {
  begin,
  browserCookie,
  decide,
  decisionResult,
  advance,
  remember,
  unchanged,
  checked,
  failure,
  scopes,
  list,
  state,
  verifyAccess,
  origin,
  exchange,
  accountsSnapshot,
  type Consent,
} from '../../support/claude.js';
import { seedExpense, seedSession, seedIdentity } from '../../support/seed.js';
import type { LedgerWorld } from '../../support/world.js';

const req = (world: LedgerWorld) => world.get<Consent>('claude:req');

async function setup(world: LedgerWorld) {
  await seedExpense(world, { owner: 'Alice', amount: '100', item: '午餐' });
  world.set('claude:req', await begin(world));
  await remember(world);
}

Given('旅伴有一筆可用的 Claude 授權請求', async ({ world }) => {
  await setup(world);
});

Given('旅伴的 Claude 授權請求 {string}', async ({ world }, status: string) => {
  await setup(world);
  if (status === '已過期') advance(world, 86400000);
  else {
    expect(status).toBe('已同意');
    const callback = decisionResult(await decide(world, req(world), 'approve'), req(world));
    expect(callback.has('code')).toBe(true);
  }
  const res = await world.api.get(req(world).path, {
    headers: { cookie: await browserCookie(world) },
  });
  expect(res.status()).toBe(409);
  await remember(world);
});

async function credentials(world: LedgerWorld, kind: string) {
  const headers: Record<string, string> = { origin: origin(world) };
  if (kind === '外部網站') headers.origin = 'https://untrusted.invalid';
  else if (kind === '另一個旅帳帳號')
    headers.cookie = await browserCookie(world, (await seedIdentity(world, 'Bob')).cookie);
  else if (kind === '未登入') headers.cookie = await browserCookie(world, '');
  else {
    expect(kind).toBe('另一個瀏覽器');
    headers.cookie = (await seedSession(world, 'Alice')).cookie;
    world.set('claude:fresh', true);
  }
  world.set('claude:headers', headers);
}

Given('預覽授權的人使用 {string}', async ({ world }, kind: string) => credentials(world, kind));

Given('授權決定來自 {string}', async ({ world }, kind: string) => credentials(world, kind));

async function act(world: LedgerWorld, choice?: string) {
  const api = world.state.has('claude:fresh')
    ? await request.newContext({ baseURL: world.origin })
    : world.api;
  const headers = {
    cookie: await browserCookie(world),
    ...(world.state.get('claude:headers') as Record<string, string>),
  };
  world.response = choice
    ? await decide(world, req(world), choice, api, headers)
    : await api.get(req(world).path, { headers, maxRedirects: 0 });
  if (api !== world.api) world.set('claude:api', api);
}

When('旅伴預覽原授權請求', async ({ world }) => act(world));

Then('授權預覽只列本人帳號及 Claude 的已驗證權限', async ({ world }) => {
  const { id, name } = world.users.get('Alice')!;
  const view = await checked(world, 200).json();
  expect({ ...view, scopes: [...view.scopes].sort() }).toEqual({
    account: { id, name },
    service: 'claude',
    scopes,
  });
});

Then('授權預覽因 {string} 受阻', async ({ world }, kind: string) => {
  if (kind === '未登入') await failure(world, 401, 'UNAUTHENTICATED');
  else await failure(world, 404, 'NOT_FOUND');
});

async function preview(world: LedgerWorld) {
  const res = await world.api.get(req(world).path, {
    headers: { cookie: await browserCookie(world) },
    maxRedirects: 0,
  });
  expect(res.status()).toBe(200);
  expect((await res.json()).account.id).toBe(world.users.get('Alice')!.id);
}

Then('本次預覽沒有核發授權或變更連線', async ({ world }) => {
  await unchanged(world);
  await preview(world);
});

When('旅伴送出 Claude 授權決定 {string}', async ({ world }, choice: string) => {
  expect(['同意', '拒絕']).toContain(choice);
  await act(world, choice === '同意' ? 'approve' : 'deny');
});

async function closed(world: LedgerWorld) {
  const response = await world.api.get(req(world).path, {
    headers: { cookie: await browserCookie(world) },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(409);
  expect((await response.json()).code).toBe('MCP_CONSENT_INACTIVE');
}

Then('原請求的一次性授權碼返回原 Claude 授權流程', async ({ world }) => {
  const params = decisionResult(world.response!, req(world));
  expect(params.has('error')).toBe(false);
  expect(params.getAll('code').length).toBe(1);
  expect(Boolean(params.get('code'))).toBe(true);
  await closed(world);
  world.set('claude:code', params.get('code'));
});

Then('Claude 完成授權前沒有新連線可用', async ({ world }) => {
  expect(await list(world)).toEqual([]);
  expect(await accountsSnapshot(world)).toEqual(world.get('claude:ledger'));
  const code = world.get<string>('claude:code');
  expect((await exchange(world, req(world), code)).status()).toBe(200);
  const replay = await exchange(world, req(world), code);
  expect(replay.status()).toBe(400);
  expect((await replay.json()).error).toBe('invalid_grant');
});

Then('原 Claude 授權流程收到拒絕結果且既有連線仍可用', async ({ world }) => {
  const params = decisionResult(world.response!, req(world));
  expect(params.get('error')).toBe('access_denied');
  expect(params.has('code')).toBe(false);
  await closed(world);
  await unchanged(world, true);
  await verifyAccess(world, state(world), true);
});

Then('失效的授權決定留在旅帳且未核發新授權', async ({ world }) => {
  const res = checked(world, 409);
  expect(res.headers()['content-type']).toContain('text/html');
  expect(await res.text()).toMatch(/<a\b[^>]*href=["']\/["']/i);
  await closed(world);
  await unchanged(world);
});

Then('授權決定因 {string} 被拒且原請求保持可用', async ({ world }, kind: string) => {
  if (kind === '外部網站') await failure(world, 403, 'REQUEST_ORIGIN_REJECTED');
  else await failure(world, 404, 'NOT_FOUND');
  await unchanged(world);
  await preview(world);
});
