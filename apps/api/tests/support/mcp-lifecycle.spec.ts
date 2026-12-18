import { z } from 'zod';
import { test, expect } from './fixtures.js';
import {
  authorize,
  begin,
  decide,
  decisionResult,
  exchange,
  clientId,
  connections,
  cookie,
  origin,
  original,
  verifyAccess,
  detail,
} from './claude.js';
import { withMcpClient } from './mcp.js';
import { seedTrip } from './seed.js';

test('OAuth rotation preserves a prepared expense and revocation ends the entire grant', async ({
  world,
}) => {
  const connection = await original(world);
  const trip = await seedTrip(world, 'OAuth', 'Alice');
  const {
    rows: [member],
  } = await world.db.query("SELECT id FROM trip_members WHERE trip_id=$1 AND role='owner'", [
    trip.id,
  ]);
  const prepared = await withMcpClient(world.origin, connection.access, async (client) => {
    const result = await client.callTool({
      name: 'prepare_expense',
      arguments: {
        tripId: trip.id,
        payerMemberId: member.id,
        shareMemberIds: [member.id],
        item: '晚餐',
        amount: '128',
        spentOn: '2026-12-12',
        currencyCode: 'JPY',
      },
    });

    return z
      .object({
        status: z.literal('success'),
        data: z.object({
          operationId: z.uuid(),
          commitToken: z.string().min(1),
          expenseId: z.uuid(),
        }),
      })
      .parse(result.structuredContent).data;
  });
  const refresh = await world.api.post(connection.endpoint, {
    form: {
      grant_type: 'refresh_token',
      client_id: clientId,
      resource: origin(world) + '/mcp',
      refresh_token: connection.refresh,
    },
  });
  expect(refresh.status()).toBe(200);
  const body = await refresh.json();
  expect(
    Boolean(body.access_token && body.refresh_token && body.refresh_token !== connection.refresh),
  ).toBe(true);
  const rotated = { ...connection, access: body.access_token, refresh: body.refresh_token };
  expect(await detail(world, rotated)).toEqual({ id: connection.id, state: 'active' });
  await withMcpClient(world.origin, rotated.access, async (client) => {
    const { operationId, commitToken, expenseId } = prepared;
    const invalid = await client.callTool({
      name: 'submit_expense',
      arguments: { operationId, commitToken: commitToken + 'x' },
    });
    expect(invalid.structuredContent).toMatchObject({
      status: 'rejected',
      code: 'VALIDATION_ERROR',
    });
    for (let i = 0; i < 2; i++) {
      const saved = await client.callTool({
        name: 'submit_expense',
        arguments: { operationId, commitToken },
      });
      expect(saved.structuredContent).toMatchObject({
        status: 'success',
        data: { operationId, outcome: 'committed', expense: { id: expenseId } },
      });
    }
  });
  expect(
    (await world.db.query('SELECT id FROM expenses WHERE trip_id=$1', [trip.id])).rows,
  ).toEqual([{ id: prepared.expenseId }]);
  const deleted = await world.api.delete(connections + '/' + connection.id, {
    headers: { origin: origin(world), cookie: cookie(world) },
  });
  expect(deleted.status()).toBe(200);
  await verifyAccess(world, connection, false);
  await verifyAccess(world, rotated, false);
});

for (const grant of ['refresh', 'code'] as const) {
  test(
    'revocation queued before ' + grant + ' exchange prevents grant revival',
    async ({ world }) => {
      const alice = await original(world);
      const bob = await authorize(world, 'Bob');
      const req = await begin(world);
      const code = decisionResult(await decide(world, req, 'approve'), req).get('code')!;
      expect(code).toBeTruthy();
      const lock = await world.db.connect();
      try {
        await lock.query('BEGIN');
        await lock.query('SELECT id FROM auth."user" WHERE id=$1 FOR UPDATE', [
          world.users.get('Alice')!.id,
        ]);
        const waiting = async () =>
          Number(
            (
              await world.db.query(
                `SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND wait_event_type='Lock' AND query LIKE 'SELECT id FROM auth."user"%FOR UPDATE'`,
              )
            ).rows[0].count,
          );
        const revoke = world.api.delete(connections + '/' + alice.id, {
          headers: { origin: origin(world), cookie: cookie(world) },
        });
        await expect.poll(waiting).toBe(1);
        const request =
          grant === 'code'
            ? exchange(world, req, code)
            : world.api.post(alice.endpoint, {
                form: {
                  grant_type: 'refresh_token',
                  client_id: clientId,
                  resource: origin(world) + '/mcp',
                  refresh_token: alice.refresh,
                },
              });
        await expect.poll(waiting).toBe(2);
        await lock.query('COMMIT');
        expect((await revoke).status()).toBe(200);
        const result = await request;
        expect(result.status()).toBe(400);
        expect(await result.json()).toMatchObject({ error: 'invalid_grant' });
      } finally {
        await lock.query('ROLLBACK');
        lock.release();
      }
      expect((await exchange(world, req, code)).status()).toBe(400);
      await verifyAccess(world, alice, false);
      await verifyAccess(world, bob, true);
    },
  );
}
