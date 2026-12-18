import { request } from '@playwright/test';
import { Given, When, Then, expect } from '../../support/fixtures.js';
import {
  approvedCode,
  authorize,
  advance,
  remember,
  unchanged,
  checked,
  failure,
  scopes,
  list,
  state,
  verifyAccess,
  cookie,
  origin,
  exchange,
  accountsSnapshot,
  connections,
  detail,
  original,
  type Connection,
  type Consent,
} from '../../support/claude.js';
import type { LedgerWorld } from '../../support/world.js';

const path = (world: LedgerWorld) => connections + '/' + state(world).id;

async function remove(world: LedgerWorld) {
  return world.api.delete(path(world), {
    headers: {
      cookie: cookie(world),
      origin: (world.state.get('claude:origin') as string) ?? origin(world),
    },
    maxRedirects: 0,
  });
}

Given('旅伴已有可用的 Claude 連線', async ({ world }) => {
  if (world.state.has('claude:req')) {
    const other = await request.newContext({ baseURL: world.origin });
    try {
      await original(world, 'Alice', other);
    } finally {
      await other.dispose();
    }
  } else {
    await original(world);
    await approvedCode(world);
  }
  await remember(world);
});

async function statusOf(world: LedgerWorld, c: Connection, status: string) {
  expect(await detail(world, c)).toEqual({ id: c.id, state: status });
}

Given('旅伴的連線帳號情境為 {string}', async ({ world }, kind: string) => {
  const revoked = await original(world);
  expect((await remove(world)).status()).toBe(200);
  const expired = await authorize(world);
  advance(world, 366 * 86400000);
  await statusOf(world, expired, 'expired');
  const bob = await authorize(world, 'Bob');
  if (kind === '本人有新舊連線及他人連線') world.set('claude:new', await authorize(world));
  else expect(kind).toBe('本人無可用連線');
  await statusOf(world, revoked, 'revoked');
  await statusOf(world, bob, 'active');
  await remember(world);
});

When('旅伴查詢自己可用的 Claude 連線', async ({ world }) => {
  world.response = await world.api.get(connections, {
    headers: { cookie: cookie(world) },
    maxRedirects: 0,
  });
});

const latest = (world: LedgerWorld) => world.get<Connection>('claude:new');
Then('可用 Claude 連線清單為 {string}', async ({ world }, kind: string) => {
  const result = await checked(world, 200).json();
  if (kind === '只列本人新連線') {
    expect(result.connections).toHaveLength(1);
    result.connections[0].scopes.sort();
    expect(result).toEqual({ connections: [{ id: latest(world).id, service: 'claude', scopes }] });
  } else {
    expect(kind).toBe('沒有可用連線');
    expect(result).toEqual({ connections: [] });
  }
  await unchanged(world);
});

function statusName(value: string) {
  const names: Record<string, string> = {
    仍可使用: 'active',
    已撤銷: 'revoked',
    已到期: 'expired',
  };
  expect(names[value]).toBeDefined();

  return names[value]!;
}

Given('旅伴的原 Claude 連線目前 {string}', async ({ world }, value: string) => {
  const old = await original(world);
  if (value === '已撤銷') expect((await remove(world)).status()).toBe(200);
  if (value === '已到期') advance(world, 366 * 86400000);
  await statusOf(world, old, statusName(value));
  await remember(world);
});

Given('旅伴已用新連線取代原 Claude 連線', async ({ world }) => {
  const old = await original(world);
  await approvedCode(world);
  const replacement = await authorize(world);
  expect(replacement.id).not.toBe(old.id);
  await statusOf(world, old, 'revoked');
  world.set('claude:new', replacement);
  await remember(world);
});

Given('旅伴指定另一帳號的 Claude 連線', async ({ world }) => {
  await original(world, 'Bob');
  await remember(world);
});

Given('撤銷要求來自外部網站', async ({ world }) => {
  world.set('claude:origin', 'https://untrusted.invalid');
});

When('旅伴查證原 Claude 連線', async ({ world }) => {
  world.response = await world.api.get(path(world), {
    headers: { cookie: cookie(world) },
    maxRedirects: 0,
  });
});

When('旅伴撤銷原 Claude 連線', async ({ world }) => {
  world.response = await remove(world);
});

async function resultStatus(world: LedgerWorld, status: string) {
  expect(await checked(world, 200).json()).toEqual({ id: state(world).id, state: status });
  await statusOf(world, state(world), status);
}

Then('原 Claude 連線查證為 {string}', async ({ world }, value: string) => {
  await resultStatus(world, statusName(value));
  await unchanged(world);
});

Then('原 Claude 連線已撤銷且其憑據皆失效', async ({ world }) => {
  await resultStatus(world, 'revoked');
  expect((await list(world)).map((c) => c.id)).not.toContain(state(world).id);
  await verifyAccess(world, state(world), false);
  const { req, code } = world.get<{ req: Consent; code: string }>('claude:pending');
  const denied = await exchange(world, req, code);
  expect(denied.status()).toBe(400);
  expect((await denied.json()).error).toBe('invalid_grant');
  await statusOf(world, state(world), 'revoked');
  expect((await list(world)).map((c) => c.id)).toEqual(
    world.state.has('claude:new') ? [latest(world).id] : [],
  );
});

Then('本人的新 Claude 連線仍可使用', async ({ world }) => {
  await statusOf(world, latest(world), 'active');
  expect((await list(world)).map((c) => c.id)).toEqual([latest(world).id]);
  await verifyAccess(world, latest(world), true);
  await statusOf(world, state(world), 'revoked');
});

Then('原連線維持到期且無法再使用', async ({ world }) => {
  await resultStatus(world, 'expired');
  await verifyAccess(world, state(world), false);
  await statusOf(world, state(world), 'expired');
});

async function retained(world: LedgerWorld) {
  await unchanged(world);
  await statusOf(world, state(world), 'active');
  await verifyAccess(world, state(world), true);
}

Then('旅伴查不到指定連線且原擁有者的連線保持可用', async ({ world }) => {
  await failure(world, 404, 'NOT_FOUND');
  await retained(world);
});

Then('撤銷要求被拒且原 Claude 連線仍可使用', async ({ world }) => {
  await failure(world, 403, 'REQUEST_ORIGIN_REJECTED');
  await retained(world);
});

Then('連線變更前後的帳務紀錄一致', async ({ world }) => {
  expect(await accountsSnapshot(world)).toEqual(world.get('claude:ledger'));
});
