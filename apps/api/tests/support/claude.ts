import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { seedIdentity, seedExpense, SESSION_COOKIE } from './seed.js';
import { callbackParameters, testCallback, withMcpClient } from './mcp.js';
import type { LedgerWorld } from './world.js';

export const scopes = ['ledger.read', 'ledger.write'];

export const connections = '/api/mcp/connections';

export const clientId = 'ledger-test-claude';

export const origin = (world: LedgerWorld) => world.get<string>('webOrigin');

export const cookie = (world: LedgerWorld, label = 'Alice') => world.users.get(label)!.cookie;

export interface Connection {
  id: string;
  access: string;
  refresh: string;
  endpoint: string;
  label: string;
}

export function state(world: LedgerWorld) {
  return world.get<Connection>('claude:original');
}

export async function list(world: LedgerWorld, label = 'Alice') {
  const response = await world.api.get(connections, { headers: { cookie: cookie(world, label) } });
  expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toContain('no-store');

  return (await response.json()).connections as { id: string; service: string; scopes: string[] }[];
}

export async function detail(world: LedgerWorld, connection: Connection) {
  const response = await world.api.get(connections + '/' + connection.id, {
    headers: { cookie: cookie(world, connection.label) },
  });
  expect(response.status()).toBe(200);

  return response.json();
}

export async function flow(world: LedgerWorld) {
  const base = origin(world);
  const metadata = await world.api.get('/.well-known/oauth-protected-resource/mcp');
  expect(metadata.status(), 'MCP protected resource discovery').toBe(200);
  const resource = await metadata.json();
  expect(resource.resource).toBe(base + '/mcp');
  const issuer = new URL(resource.authorization_servers[0]);
  expect(issuer.origin).toBe(base);
  const suffix = issuer.pathname === '/' ? '' : issuer.pathname;
  const response = await world.api.get('/.well-known/oauth-authorization-server' + suffix);
  expect(response.status()).toBe(200);
  const server = await response.json();
  expect(server.issuer).toBe(issuer.href.replace(/\/$/, ''));
  const authorize = new URL(server.authorization_endpoint);
  const token = new URL(server.token_endpoint);
  expect(authorize.origin).toBe(base);
  expect(token.origin).toBe(base);
  const verifier = randomBytes(48).toString('base64url');
  const state = randomUUID();
  const params = { client_id: clientId, redirect_uri: testCallback, resource: resource.resource };
  authorize.search = new URLSearchParams({
    ...params,
    state,
    response_type: 'code',
    scope: 'ledger.read ledger.write offline_access',
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  }).toString();

  return { authorize, endpoint: token.pathname, verifier, state, params };
}

export type Flow = Awaited<ReturnType<typeof flow>>;

export async function browserCookie(world: LedgerWorld, session = cookie(world), api = world.api) {
  const jar = await api.storageState();

  return [
    session,
    ...jar.cookies.filter((c) => c.name !== SESSION_COOKIE).map((c) => c.name + '=' + c.value),
  ]
    .filter(Boolean)
    .join('; ');
}

export async function begin(world: LedgerWorld, label = 'Alice', api = world.api) {
  const user = await seedIdentity(world, label);
  const request = await flow(world);
  const start = await api.get(request.authorize.pathname + request.authorize.search, {
    headers: { cookie: user.cookie },
    maxRedirects: 0,
  });
  expect([302, 303]).toContain(start.status());
  const url = new URL(start.headers().location!, origin(world));
  expect(url.origin + url.pathname).toBe(origin(world) + '/connections/consent');
  const id = url.searchParams.get('requestId');
  expect(id).toBeTruthy();
  const path = '/api/mcp/consent/' + encodeURIComponent(id!);
  const consent = await api.get(path, {
    headers: { cookie: await browserCookie(world, user.cookie, api) },
  });
  expect(consent.status()).toBe(200);
  const view = await consent.json();
  expect(view.account.id).toBe(user.id);

  return { ...request, path, label };
}

export type Consent = Awaited<ReturnType<typeof begin>>;

export async function decide(
  world: LedgerWorld,
  req: Consent,
  decision: string,
  api: APIRequestContext = world.api,
  headers: Record<string, string> = {},
) {
  return api.post(req.path, {
    form: { decision },
    headers: {
      origin: origin(world),
      cookie: await browserCookie(world, cookie(world, req.label), api),
      accept: 'text/html',
      ...headers,
    },
    maxRedirects: 0,
  });
}

export function decisionResult(response: APIResponse, req: Flow) {
  expect(response.status()).toBe(303);
  expect(response.headers()['cache-control']).toContain('no-store');
  expect(response.headers()['referrer-policy']).toBe('no-referrer');
  const params = callbackParameters(response.headers().location!);
  expect(params.get('state')).toBe(req.state);

  return params;
}

export function exchange(world: LedgerWorld, request: Flow, code: string) {
  return world.api.post(request.endpoint, {
    form: {
      ...request.params,
      grant_type: 'authorization_code',
      code_verifier: request.verifier,
      code,
    },
    maxRedirects: 0,
  });
}

export async function authorize(world: LedgerWorld, label = 'Alice', api = world.api) {
  const req = await begin(world, label, api);
  const callback = decisionResult(await decide(world, req, 'approve', api), req);
  const code = callback.get('code');
  expect(code).toBeTruthy();
  const response = await exchange(world, req, code!);
  expect(response.status()).toBe(200);
  const tokens = await response.json();
  expect(Boolean(tokens.access_token && tokens.refresh_token)).toBe(true);
  const active = await list(world, label);
  expect(active).toHaveLength(1);
  const connection: Connection = {
    id: active[0]!.id,
    access: tokens.access_token,
    refresh: tokens.refresh_token,
    endpoint: req.endpoint,
    label,
  };
  expect(await detail(world, connection)).toEqual({ id: connection.id, state: 'active' });

  return connection;
}

export async function verifyAccess(world: LedgerWorld, connection: Connection, active: boolean) {
  if (active) {
    await withMcpClient(world.origin, connection.access, async (client) => {
      const result = await client.callTool({ name: 'list_authorized_trips', arguments: {} });
      expect(result.isError).not.toBe(true);
      expect(
        result.structuredContent ??
          JSON.parse(result.content.find((p) => p.type === 'text')?.text ?? 'null'),
      ).toMatchObject({ status: 'success' });
    });

    return;
  }
  const denied = await world.api.post('/mcp', {
    headers: {
      Authorization: 'Bearer ' + connection.access,
      Accept: 'application/json, text/event-stream',
    },
    data: { jsonrpc: '2.0', id: 1, method: 'tools/list' },
  });
  expect(denied.status()).toBe(401);
  const refresh = await world.api.post(connection.endpoint, {
    form: {
      grant_type: 'refresh_token',
      refresh_token: connection.refresh,
      client_id: clientId,
      resource: origin(world) + '/mcp',
    },
  });
  expect(refresh.status()).toBe(400);
  expect((await refresh.json()).error).toBe('invalid_grant');
}

export async function accountsSnapshot(world: LedgerWorld) {
  const { rows } = await world.db.query(
    `SELECT to_jsonb(t) AS trip,
    (SELECT jsonb_agg(e ORDER BY id) FROM expenses e WHERE trip_id=t.id) AS expenses,
    (SELECT jsonb_agg(s ORDER BY expense_id,member_id) FROM expense_shares s WHERE trip_id=t.id) AS shares,
    (SELECT jsonb_agg(r ORDER BY id) FROM repayments r WHERE trip_id=t.id) AS repayments
    FROM trips t WHERE owner_id=ANY($1::text[]) ORDER BY t.id`,
    [[...world.users.values()].map((u) => u.id)],
  );

  return rows;
}

export async function original(world: LedgerWorld, label = 'Alice', api = world.api) {
  await seedIdentity(world, 'Alice');
  await seedExpense(world, { owner: label, item: '保留帳務', amount: '1200' });
  const connection = await authorize(world, label, api);
  world.set('claude:original', connection);
  world.set('claude:ledger', await accountsSnapshot(world));

  return connection;
}

export function advance(world: LedgerWorld, ms: number) {
  world.set('claude:offset', Number(world.state.get('claude:offset') ?? 0) + ms);
}

// Only hashes leave the isolated database. Check table coverage again with the provider migration.
export async function provider(world: LedgerWorld, excludeRequests = false) {
  const tables = await world.db.query<{
    name: string;
  }>(`SELECT format('%I.%I',schemaname,tablename) AS name FROM pg_tables
 WHERE schemaname NOT IN ('pg_catalog','information_schema') AND tablename ~* '(oauth|mcp|consent|grant|access_token|refresh_token|authorization_code)'
 AND tablename !~ '^test_' ORDER BY 1`);
  expect(tables.rows.length).toBeGreaterThan(0);
  const snapshot: Record<string, string[]> = {};
  for (const { name } of tables.rows) {
    if (excludeRequests && /request|interaction|consent/i.test(name)) continue;
    snapshot[name] = (
      await world.db.query('SELECT md5(to_jsonb(t)::text) AS digest FROM ' + name + ' t ORDER BY 1')
    ).rows.map((r) => r.digest);
  }

  return snapshot;
}

export async function remember(world: LedgerWorld) {
  world.set('claude:ledger', await accountsSnapshot(world));
  world.set('claude:provider', await provider(world));
  world.set('claude:issued', await provider(world, true));
  world.set('claude:list', await list(world));
}

export async function unchanged(world: LedgerWorld, excludeRequests = false) {
  expect(await provider(world, excludeRequests)).toEqual(
    world.get(excludeRequests ? 'claude:issued' : 'claude:provider'),
  );
  expect(await list(world)).toEqual(world.get('claude:list'));
  expect(await accountsSnapshot(world)).toEqual(world.get('claude:ledger'));
}

export function checked(world: LedgerWorld, status: number) {
  const res = world.response!;
  expect(res.status()).toBe(status);
  expect(res.headers()['cache-control']).toContain('no-store');
  if (world.state.has('claude:req')) expect(res.headers()['referrer-policy']).toBe('no-referrer');
  expect(res.headers().location).toBeUndefined();

  return res;
}

export async function failure(world: LedgerWorld, status: number, code: string) {
  const response = checked(world, status);
  const body = await response.json();
  expect(body).toEqual({ code, message: expect.any(String) });
  expect(body.message).not.toMatch(/Alice|Bob|Claude|ledger\.|https?:|active|revoked|expired/i);
  for (const user of world.users.values()) expect(body.message).not.toContain(user.id);
}

export async function approvedCode(world: LedgerWorld) {
  const req = await begin(world);
  const params = decisionResult(await decide(world, req, 'approve'), req);
  const code = params.get('code');
  expect(Boolean(code)).toBe(true);
  world.set('claude:pending', { req, code });
}
