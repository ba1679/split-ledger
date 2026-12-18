import { withMcpClient } from '../../support/mcp.js';
import { randomUUID } from 'node:crypto';
import type { DataTable } from 'playwright-bdd';
import { Given, When, Then, expect } from '../../support/fixtures.js';
import { insertExpenseFixture } from '../../support/seed.js';
import { currentTrip, rememberLedger, unchanged } from '../../support/mcp-ledger.js';
import { callTool, success, type ToolResult } from '../../support/mcp-tools.js';
import { lunchTrip, prepareLunch } from '../../support/mcp-lunch.js';
import type { LedgerWorld } from '../../support/world.js';

Given(
  '{string}可讀取{string}並連結本人，最新安排如下：',
  async ({ world }, label: string, name: string, table: DataTable) => {
    await lunchTrip(world, label, name, false, true);
    const trip = currentTrip(world);
    const client = await world.db.connect();
    try {
      await client.query('BEGIN');
      for (const row of table.hashes()) {
        const minorUnit = row.幣別 === 'TWD' ? 2 : 0;
        const id = randomUUID();
        await insertExpenseFixture(client, {
          id,
          ownerId: trip.owner_id,
          tripId: trip.id,
          categoryId: null,
          item: '代墊',
          amountMinor: (BigInt(row.金額!) * 10n ** BigInt(minorUnit)).toString(),
          currencyCode: row.幣別!,
          minorUnit,
          spentOn: '2026-12-12',
          payerMemberId: trip.members[row.收款人!],
        });
        await client.query(
          'INSERT INTO expense_shares(owner_id,trip_id,expense_id,member_id) VALUES($1,$2,$3,$4)',
          [trip.owner_id, trip.id, id, trip.members[row.付款人!]],
        );
      }
      await client.query('UPDATE trips SET accounting_revision=accounting_revision+1 WHERE id=$1', [
        trip.id,
      ]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
    await rememberLedger(world);
  },
);

When('{string}查詢{string}本人應付', async ({ world }, label: string, name: string) => {
  expect(currentTrip(world).name).toBe(name);
  await callTool(world, label, 'get_my_payables', { tripId: currentTrip(world).id });
});

async function payables(world: LedgerWorld, status: string, items: unknown[]) {
  const result = success(world);
  expect(result).toEqual({
    tripId: currentTrip(world).id,
    identityStatus: status,
    accountingRevision: world.get<{ accounting_revision: string }>('mcp:before')
      .accounting_revision,
    payables: expect.arrayContaining(items),
  });
  expect(result.payables).toHaveLength(items.length);
  await unchanged(world);
}

Then('本人應付僅有以下原幣別安排且帳務未變：', async ({ world }, table: DataTable) => {
  const expected = table.hashes().map((row) => {
    const minorUnit = row.幣別 === 'TWD' ? 2 : 0;

    return {
      creditorMemberId: currentTrip(world).members[row.收款人!],
      creditorName: row.收款人,
      currencyCode: row.幣別,
      amount: {
        numerator: (BigInt(row.金額!) * 10n ** BigInt(minorUnit)).toString(),
        denominator: '1',
        minorUnit,
      },
    };
  });
  await payables(world, 'linked', expected);
});

Given(
  '{string}可讀取{string}並連結本人但無本人應付',
  async ({ world }, label: string, name: string) => {
    await lunchTrip(world, label, name, false, true);
  },
);

Then('本人應付狀態為未連結且安排為空', async ({ world }) => {
  await payables(world, 'not_linked', []);
});

Then('本人應付狀態為已連結且安排為空', async ({ world }) => {
  await payables(world, 'linked', []);
});

Given('{string}的旅帳授權為{string}', async ({ world }, label: string, status: string) => {
  if (status === '撤銷') await prepareLunch(world, label);
  else await lunchTrip(world, label, '東京旅行');
  if (status === '缺少' || status === '只有旅帳登入') {
    world.state.delete('mcp:token');
    if (status === '只有旅帳登入') world.set('mcp:cookie', world.users.get(label)!.cookie);

    return;
  }
  const changes: Record<string, string> = {
    撤銷: 'revoked_at=now()',
    過期: "expires_at=now()-interval '1 hour'",
    用於其他服務: "audience='https://other.test/mcp'",
  };
  const update = await world.db.query(
    'UPDATE test_mcp_grants SET ' + changes[status] + ' WHERE id=$1',
    [world.get('mcp:connection')],
  );
  expect(update.rowCount).toBe(1);
});

When('{string}呼叫{string}工具', async ({ world }, label: string, tool: string) => {
  const trip = currentTrip(world);
  const tools: Record<string, string> = {
    查可用旅行: 'list_authorized_trips',
    查本人應付: 'get_my_payables',
    查證支出: 'get_expense_operation',
    準備支出: 'prepare_expense',
    提交支出: 'submit_expense',
  };
  const name = tools[tool]!;
  const headers: Record<string, string> = { Accept: 'application/json, text/event-stream' };
  if (world.state.has('mcp:cookie')) headers.Cookie = world.get('mcp:cookie');
  if (world.state.has('mcp:token'))
    headers.Authorization = 'Bearer ' + world.get<string>('mcp:token');
  const tripId = trip.id;
  const args: Record<string, unknown> = {
    list_authorized_trips: {},
    get_my_payables: { tripId },
    get_expense_operation: {
      tripId,
      operationId: world.state.has('mcp:operation')
        ? world.get<{ operationId: string }>('mcp:operation').operationId
        : randomUUID(),
    },
    prepare_expense: {
      tripId,
      item: '午餐',
      amount: '1200',
      currencyCode: 'JPY',
      spentOn: '2026-12-12',
      payerMemberId: trip.members[label],
      shareMemberIds: [trip.members[label], trip.members['小安']],
    },
    submit_expense: world.state.get('mcp:operation'),
  };
  expect(args[name]).toBeDefined();
  if (world.state.has('mcp:scope')) {
    const responses: Response[] = [];
    await withMcpClient(
      world.origin,
      world.get('mcp:token'),
      async (client) => {
        try {
          await client.callTool({ name, arguments: args[name] as Record<string, unknown> });
        } catch (error) {
          if (responses.length !== 1 || responses[0]!.status !== 403) throw error;
        }
      },
      (response) => responses.push(response),
    );
    expect(responses).toHaveLength(1);
    world.set('mcp:denied', responses[0]);

    return;
  }
  world.response = await world.api.post('/mcp', {
    headers,
    data: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args[name] } },
  });
});

async function denied(world: LedgerWorld, status: number) {
  const response = status === 403 ? world.get<Response>('mcp:denied') : world.response!;
  expect(typeof response.status === 'number' ? response.status : response.status()).toBe(status);
  const body = await response.text();
  for (const value of [
    currentTrip(world).id,
    '東京旅行',
    '阿凱',
    '小安',
    '1200',
    '"payables"',
    '"structuredContent"',
  ])
    expect(body).not.toContain(value);
  await unchanged(world);
}

Then('工具請求未經授權且帳務未變', async ({ world }) => {
  await denied(world, 401);
  expect(world.response!.headers()['www-authenticate']).toMatch(/^Bearer .*resource_metadata=/i);
});

Given('{string}的旅帳授權只有{string}範圍', async ({ world }, label: string, scope: string) => {
  world.set('mcp:scope', scope);
  if (scope === '只讀') await prepareLunch(world, label);
  else await lunchTrip(world, label, '東京旅行');
  const result = await world.db.query('UPDATE test_mcp_grants SET scopes=$1 WHERE id=$2', [
    [scope === '只讀' ? 'ledger.read' : 'ledger.write'],
    world.get('mcp:connection'),
  ]);
  expect(result.rowCount).toBe(1);
});

Then('工具請求因範圍不足被拒且帳務未變', async ({ world }) => {
  await denied(world, 403);
});

async function revokeShare(world: LedgerWorld) {
  const updated = await world.db.query(
    'UPDATE trip_shares SET ended_at=now(),former_linked_member_id=linked_member_id,linked_member_id=NULL WHERE id=$1 AND ended_at IS NULL',
    [currentTrip(world).shareId],
  );
  expect(updated.rowCount).toBe(1);
  await rememberLedger(world);
}

Given(
  '{string}的連線有效但{string}共享權已撤銷',
  async ({ world }, label: string, name: string) => {
    await lunchTrip(world, label, name, false, true);
    await revokeShare(world);
  },
);

async function invisible(world: LedgerWorld) {
  const result = world.get<ToolResult>('mcp:result');
  expect(result).toMatchObject({ status: 'rejected', code: 'NOT_FOUND' });
  expect(result.data).toBeUndefined();
  for (const value of [currentTrip(world).id, '東京旅行', '午餐', '小安', '1200'])
    expect(JSON.stringify(result)).not.toContain(value);
  await unchanged(world);
}

Then('旅行不可見且不洩漏帳務', async ({ world }) => {
  await invisible(world);
});

Given(
  '{string}的午餐操作已準備但{string}共享權已撤銷',
  async ({ world }, label: string, name: string) => {
    await prepareLunch(world, label, name);
    await revokeShare(world);
  },
);

Then('旅行不可見且沒有新支出或成功收據', async ({ world }) => {
  await invisible(world);
});
