import { z } from 'zod';
import { test, expect } from './fixtures.js';
import { authorize, cookie } from './claude.js';
import { withMcpClient } from './mcp.js';
import { lunchTrip, lunch } from './mcp-lunch.js';
import { currentTrip, snapshot } from './mcp-ledger.js';

test('lost MCP submit response can be checked and replayed once across both ledger views', async ({
  world,
}) => {
  await lunchTrip(world, '阿凱', '東京旅行');
  const trip = currentTrip(world);
  const { access } = await authorize(world, '阿凱');
  const prepared = await withMcpClient(world.origin, access, async (client) =>
    client.callTool({ name: 'prepare_expense', arguments: lunch(world) }),
  );
  const {
    data: { operationId, commitToken, expenseId },
  } = z
    .object({
      status: z.literal('success'),
      data: z.object({ operationId: z.uuid(), commitToken: z.string(), expenseId: z.uuid() }),
    })
    .parse(prepared.structuredContent);
  expect((await snapshot(world)).expenses).toBeNull();
  const submit = { name: 'submit_expense', arguments: { operationId, commitToken } };
  // Drop the successful HTTP response before it reaches the MCP client.
  let dropped = 0;
  await expect(
    withMcpClient(
      world.origin,
      access,
      (client) => client.callTool(submit),
      (response) => {
        expect(response.status).toBe(200);
        dropped++;
        throw new Error('Lost submit response');
      },
    ),
  ).rejects.toThrow();
  expect(dropped).toBe(1);
  const saved = await snapshot(world);
  expect(saved.expenses).toHaveLength(1);
  expect(saved.receipts).toHaveLength(1);
  await withMcpClient(world.origin, access, async (client) => {
    const check = await client.callTool({
      name: 'get_expense_operation',
      arguments: { tripId: trip.id, operationId },
    });
    const result = {
      status: 'success',
      data: { operationId, outcome: 'committed', expense: { id: expenseId } },
    };
    expect(check.structuredContent).toMatchObject(result);
    expect((await client.callTool(submit)).structuredContent).toMatchObject(result);
  });
  expect(await snapshot(world)).toEqual(saved);
  for (const viewer of ['小李', '阿凱']) {
    const response = await world.api.get('/api/trips/' + trip.id + '/expenses', {
      headers: { cookie: cookie(world, viewer) },
    });
    expect(response.status()).toBe(200);
    const { items } = await response.json();
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      id: expenseId,
      item: '午餐',
      currencyCode: 'JPY',
      amount: '1200',
      payerMemberId: trip.members['阿凱'],
    });
    expect(items[0].shares).toHaveLength(2);
    for (const name of ['阿凱', '小安'])
      expect(items[0].shares).toContainEqual({
        memberId: trip.members[name],
        amount: { numerator: '600', denominator: '1', minorUnit: 0 },
      });
  }
});
