import { lunchTrip, lunch, prepareLunch, seedCommittedLunch } from '../../support/mcp-lunch.js';

import { randomUUID } from 'node:crypto';
import type { DataTable } from 'playwright-bdd';
import { Given, When, Then, expect } from '../../support/fixtures.js';
import { currentTrip, rememberLedger, snapshot, unchanged } from '../../support/mcp-ledger.js';
import { callTool, success, type ToolResult } from '../../support/mcp-tools.js';
import type { LedgerWorld } from '../../support/world.js';

Given(
  '{string}可寫入{string}且阿凱與小安為啟用成員',
  async ({ world }, label: string, name: string) => {
    await lunchTrip(world, label, name);
  },
);

When(
  '{string}準備{string}的支出：',
  async ({ world }, label: string, name: string, table: DataTable) => {
    expect(currentTrip(world).name).toBe(name);
    const input = lunch(world, table.hashes()[0]!);
    world.set('mcp:input', input);
    await callTool(world, label, 'prepare_expense', input);
  },
);

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
Then('準備結果固定操作與支出的識別及憑據且帳本沒有新支出', async ({ world }) => {
  const prepared = success(world);
  const input = world.get<ReturnType<typeof lunch>>('mcp:input');
  expect(prepared).toMatchObject({
    tripId: input.tripId,
    operationId: expect.stringMatching(uuid),
    expenseId: expect.stringMatching(uuid),
    commitToken: expect.stringMatching(/\S/),
  });
  const normalized = prepared.normalizedExpense as typeof input & { categoryId?: string | null };
  expect({
    ...normalized,
    shareMemberIds: undefined,
    categoryId: normalized.categoryId ?? null,
  }).toEqual({
    ...input,
    shareMemberIds: undefined,
    categoryId: null,
  });
  expect([...normalized.shareMemberIds].sort()).toEqual([...input.shareMemberIds].sort());
  expect(prepared.normalizedExpense).not.toHaveProperty('photo');
  await unchanged(world);
});

Given(
  '{string}有{string}已準備的午餐操作且仍可寫入',
  async ({ world }, label: string, name: string) => {
    await prepareLunch(world, label, name);
  },
);

async function submit({ world }: { world: LedgerWorld }, label: string) {
  await callTool(world, label, 'submit_expense', world.get('mcp:operation'));
}

When('{string}提交原午餐操作', submit);

function originalId(world: LedgerWorld) {
  return world.get<{ operationId: string }>('mcp:operation').operationId;
}

async function savedLunch(world: LedgerWorld) {
  const state = await snapshot(world);
  const trip = currentTrip(world);
  const id = world.get<string>('mcp:expenseId');
  expect(state.expenses).toHaveLength(1);
  expect(state.expenses[0]).toMatchObject({
    id,
    item: '午餐',
    currency_code: 'JPY',
    amount_minor: 1200,
    minor_unit: 0,
    spent_on: '2026-12-12',
    payer_member_id: trip.members['阿凱'],
    creator_account_id: world.get('mcp:actor'),
  });
  expect(state.receipts).toHaveLength(1);
  expect(state.receipts[0]).toMatchObject({
    operation_id: originalId(world),
    result_id: id,
    actor_account_id: world.get('mcp:actor'),
  });
  expect(state.shares).toHaveLength(2);
  // expense_shares stores membership. Equal parts are derived from the expense in minor units.
  const total = BigInt(state.expenses[0].amount_minor);
  const count = BigInt(state.shares.length);
  expect(total % count).toBe(0n);
  expect(total / count).toBe(600n);
  expect(state.receipts[0].kind).toBe('create_expense');
  expect(state.expenses[0].category_id).toBeNull();
  for (const member of ['阿凱', '小安'])
    expect(state.shares).toContainEqual(
      expect.objectContaining({ expense_id: id, member_id: trip.members[member] }),
    );
}

Then('午餐提交成功並保存以下帳務：', async ({ world }, table: DataTable) => {
  const row = table.hashes()[0]!;
  const trip = currentTrip(world);
  const data = success(world);
  expect(data).toMatchObject({
    operationId: originalId(world),
    outcome: 'committed',
    expense: {
      id: world.get('mcp:expenseId'),
      tripId: trip.id,
      item: row.品項,
      spentOn: row.日期,
      currencyCode: row.幣別,
      amount: row.金額,
      payerMemberId: trip.members[row.付款人!],
    },
  });
  const expense = data.expense as { shares: unknown[] };
  expect(expense).not.toHaveProperty('photo');
  expect(expense.shares).toHaveLength(2);
  for (const member of row.分攤者!.split('、'))
    expect(expense.shares).toContainEqual({
      memberId: trip.members[member],
      amount: { numerator: row.各人份額, denominator: '1', minorUnit: 0 },
    });
  await savedLunch(world);
});

Given('{string}的午餐原操作已入帳且原回應遺失', async ({ world }, label: string) => {
  await seedCommittedLunch(world, label);
  await savedLunch(world);
  await rememberLedger(world);
});

When('{string}重送原午餐操作', submit);

async function committed(world: LedgerWorld) {
  expect(success(world)).toMatchObject({ operationId: originalId(world), outcome: 'committed' });
  await savedLunch(world);
  await unchanged(world);
}

Then('原操作回覆成功且午餐仍只有一筆', async ({ world }) => {
  await committed(world);
});

When('{string}查證原午餐操作', async ({ world }, label: string) => {
  await callTool(world, label, 'get_expense_operation', {
    tripId: currentTrip(world).id,
    operationId: originalId(world),
  });
});

Then('原操作查證為已提交且午餐仍只有一筆', async ({ world }) => {
  await committed(world);
  expect(success(world).expense).toMatchObject({
    id: world.get('mcp:expenseId'),
    amount: '1200',
    currencyCode: 'JPY',
    item: '午餐',
  });
});

Given(
  '{string}有{string}待確認的午餐操作且沒有可查收據',
  async ({ world }, label: string, name: string) => {
    await lunchTrip(world, label, name);
    world.set('mcp:operation', { operationId: randomUUID() });
    expect((await snapshot(world)).receipts).toBeNull();
  },
);

Then('原操作仍待確認且不能宣稱未入帳', async ({ world }) => {
  const result = world.get<ToolResult>('mcp:result');
  expect(result.status).toBe('pending');
  if (result.data)
    expect(result.data).toEqual({ operationId: originalId(world), outcome: 'pending' });
  await unchanged(world);
});

Given('{string}可寫入{string}但小安已停用', async ({ world }, label: string, name: string) => {
  await lunchTrip(world, label, name, true);
});

async function rejected(world: LedgerWorld, code: string) {
  const result = world.get<ToolResult>('mcp:result');
  expect(result).toMatchObject({ status: 'rejected', code });
  expect(result.data).toBeUndefined();
  await unchanged(world);
}

Then('支出準備被拒絕且沒有新支出', async ({ world }) => {
  await rejected(world, 'VALIDATION_ERROR');
});

Given('{string}的午餐操作已準備但小安已停用', async ({ world }, label: string) => {
  await prepareLunch(world, label);
  const trip = currentTrip(world);
  const result = await world.db.query(
    "UPDATE trip_members SET is_active=false WHERE id=$1 AND role='companion' RETURNING is_active",
    [trip.members['小安']],
  );
  expect(result.rows).toEqual([{ is_active: false }]);
  await rememberLedger(world);
});

Then('支出提交被拒絕且沒有新支出或成功收據', async ({ world }) => {
  await rejected(world, 'VALIDATION_ERROR');
});

When('{string}以不同內容重送原午餐操作', async ({ world }, label: string) => {
  await callTool(world, label, 'submit_expense', world.get('mcp:conflictingOperation'));
});

Then('操作識別衝突且午餐仍只有一筆', async ({ world }) => {
  await rejected(world, 'OPERATION_ID_CONFLICT');
  await savedLunch(world);
});

When('{string}準備缺少{string}的午餐支出', async ({ world }, label: string, field: string) => {
  const keys: Record<string, string> = {
    金額: 'amount',
    日期: 'spentOn',
    分攤對象: 'shareMemberIds',
  };
  const args: Record<string, unknown> = lunch(world);
  delete args[keys[field]!];
  await callTool(world, label, 'prepare_expense', args);
});
