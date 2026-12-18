import { Given, When, Then, expect } from '../../support/fixtures.js';
import type { DataTable } from 'playwright-bdd';
import { ledgerTrip, currentTrip, unchanged } from '../../support/mcp-ledger.js';
import { callTool, success } from '../../support/mcp-tools.js';

Given(
  '{string}可讀取{string}且成員狀態如下：',
  async ({ world }, label: string, name: string, table: DataTable) => {
    await ledgerTrip(world, label, name, ['ledger.read'], table.hashes());
  },
);

When('{string}查詢{string}成員', async ({ world }, label: string, name: string) => {
  const trip = currentTrip(world);
  expect(trip.name).toBe(name);
  await callTool(world, label, 'list_trip_members', { tripId: trip.id });
});

Then('成員選項包含阿凱與小安的穩定識別且本人是阿凱', async ({ world }) => {
  const trip = currentTrip(world);
  const data = success(world);
  expect(data.tripId).toBe(trip.id);
  expect(data.personalMemberId).toBe(trip.members['阿凱']);
  expect(data.members).toHaveLength(2);
  expect(data.members).toEqual(
    expect.arrayContaining(['阿凱', '小安'].map((name) => ({ name, id: trip.members[name] }))),
  );
  await unchanged(world);
});

Given(
  '{string}可讀取{string}但未連結本人同行者',
  async ({ world }, label: string, name: string) => {
    await ledgerTrip(
      world,
      label,
      name,
      ['ledger.read'],
      [{ 成員: '小安', 狀態: '啟用', 本人連結: '否' }],
    );
  },
);

Then('成員清單的本人識別為空', async ({ world }) => {
  const trip = currentTrip(world);
  const data = success(world);
  expect(data.personalMemberId).toBeNull();
  expect(data.tripId).toBe(trip.id);
  expect(data.members).toEqual([{ name: '小安', id: trip.members['小安'] }]);
  await unchanged(world);
});
