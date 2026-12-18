import type { DataTable } from 'playwright-bdd';
import { Given } from '../../support/fixtures.js';
import { seedAuthorizedTrips } from '../../support/mcp-trips.js';
import { seedGrant } from '../../support/mcp-grants.js';

Given(
  '{string}有有效的旅帳讀取授權及以下旅行：',
  async ({ world }, label: string, table: DataTable) => {
    await seedAuthorizedTrips(world, label, table.hashes());
    await seedGrant(world, label, ['ledger.read']);
  },
);

import { When, Then, expect } from '../../support/fixtures.js';
import { callTool, success } from '../../support/mcp-tools.js';
import { tripSnapshot } from '../../support/mcp-trips.js';

When('{string}查詢可用旅行', async ({ world }, label: string) => {
  await callTool(world, label, 'list_authorized_trips', {});
});

Then('可用旅行列出兩趟東京旅行的穩定識別與日期且不含私人旅行', async ({ world }) => {
  const ids = world.get<Map<string, string>>('mcp:trips');
  const expected = [
    { id: ids.get('東京十一月'), name: '東京旅行', startDate: '2026-11-01', endDate: '2026-11-05' },
    { id: ids.get('東京十二月'), name: '東京旅行', startDate: '2026-12-12', endDate: '2026-12-16' },
  ];
  expect(success(world).trips).toHaveLength(2);
  expect(success(world).trips).toEqual(expect.arrayContaining(expected));
  expect(await tripSnapshot(world)).toEqual(world.get('mcp:before'));
});
