import { createHash, createHmac, randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { LedgerWorld } from './world.js';
import { TEST_AUTH_SECRET } from './seed.js';
import { currentTrip, ledgerTrip, unchanged } from './mcp-ledger.js';

export async function lunchTrip(
  world: LedgerWorld,
  label: string,
  name: string,
  inactive = false,
  readOnly = false,
) {
  const rows = [
    { 成員: label, 狀態: '啟用', 本人連結: '是' },
    { 成員: '小安', 狀態: inactive ? '停用' : '啟用', 本人連結: '否' },
    { 成員: '小李', 狀態: '啟用', 本人連結: '否' },
  ];
  // Keep the owner separate from the companion whose access can change.
  await ledgerTrip(
    world,
    label,
    name,
    readOnly ? ['ledger.read'] : ['ledger.write', 'ledger.read'],
    [rows[2]!, rows[0]!, rows[1]!],
  );
}

export function lunch(
  world: LedgerWorld,
  row: Record<string, string> = {
    品項: '午餐',
    日期: '2026-12-12',
    幣別: 'JPY',
    金額: '1200',
    付款人: '阿凱',
    分攤者: '阿凱、小安',
  },
) {
  const trip = currentTrip(world);

  return {
    tripId: trip.id,
    item: row.品項,
    spentOn: row.日期,
    currencyCode: row.幣別,
    amount: row.金額,
    payerMemberId: trip.members[row.付款人!],
    shareMemberIds: row.分攤者!.split('、').map((name) => trip.members[name]),
  };
}

// Independent test issuer. The server must verify integrity and binding before any write.
function credential(world: LedgerWorld, operationId: string, expenseId: string, amount: string) {
  const payload = Buffer.from(
    JSON.stringify({
      actorId: world.get('mcp:actor'),
      connectionId: world.get('mcp:connection'),
      operationId,
      expenseId,
      normalizedExpense: { ...lunch(world), amount },
    }),
  ).toString('base64url');
  const signature = createHmac('sha256', TEST_AUTH_SECRET)
    .update('mcp-expense-v1.' + payload)
    .digest('base64url');

  return { operationId, commitToken: payload + '.' + signature };
}

export async function prepareLunch(world: LedgerWorld, label: string, name = '東京旅行') {
  await lunchTrip(world, label, name);
  const operationId = randomUUID(),
    expenseId = randomUUID();
  world.set('mcp:operation', credential(world, operationId, expenseId, '1200'));
  world.set('mcp:conflictingOperation', credential(world, operationId, expenseId, '1500'));
  world.set('mcp:expenseId', expenseId);
  await unchanged(world);
}

// Reconstruct the shared create_expense command from the signed content, independent
// of the HTTP payload used to seed the receipt. No revision or path expenseId on create.
function signedFingerprint(world: LedgerWorld, key: string, amount: string) {
  const operation = world.get<{ operationId: string; commitToken: string }>(key);
  const [encoded, signature] = operation.commitToken.split('.');
  const mac = createHmac('sha256', TEST_AUTH_SECRET)
    .update('mcp-expense-v1.' + encoded)
    .digest('base64url');
  expect(mac === signature).toBe(true);
  const claims = JSON.parse(Buffer.from(encoded!, 'base64url').toString('utf8'));
  expect(claims).toEqual({
    actorId: world.get('mcp:actor'),
    connectionId: world.get('mcp:connection'),
    operationId: world.get<{ operationId: string }>('mcp:operation').operationId,
    expenseId: world.get('mcp:expenseId'),
    normalizedExpense: { ...lunch(world), amount },
  });
  expect(operation.operationId).toBe(claims.operationId);
  const { tripId, ...fields } = claims.normalizedExpense;
  const entries = Object.entries({ id: claims.expenseId, ...fields }).sort(([a], [b]) =>
    a.localeCompare(b),
  );

  return createHash('sha256')
    .update(JSON.stringify(['create_expense', tripId, null, null, entries]))
    .digest();
}

export async function seedCommittedLunch(world: LedgerWorld, label: string) {
  await prepareLunch(world, label);
  const { tripId, ...expense } = lunch(world);
  // Existing Web command writes the ledger, revision and receipt atomically without invoking MCP.
  const res = await world.api.post('/api/trips/' + tripId + '/expenses', {
    headers: {
      cookie: world.users.get(label)!.cookie,
      origin: world.get<string>('webOrigin'),
      'X-Operation-Id': world.get<{ operationId: string }>('mcp:operation').operationId,
    },
    data: { id: world.get('mcp:expenseId'), ...expense },
  });
  expect(res.status()).toBe(201);
  const receipt = await world.db.query(
    `SELECT request_fingerprint FROM shared_operation_receipts
   WHERE actor_account_id=$1 AND operation_id=$2 AND trip_id=$3 AND result_id=$4 AND kind='create_expense'`,
    [
      world.get('mcp:actor'),
      world.get<{ operationId: string }>('mcp:operation').operationId,
      tripId,
      world.get('mcp:expenseId'),
    ],
  );
  expect(receipt.rows).toHaveLength(1);
  const fingerprint = receipt.rows[0].request_fingerprint as Buffer;
  expect(fingerprint.equals(signedFingerprint(world, 'mcp:operation', '1200'))).toBe(true);
  expect(fingerprint.equals(signedFingerprint(world, 'mcp:conflictingOperation', '1500'))).toBe(
    false,
  );
}
