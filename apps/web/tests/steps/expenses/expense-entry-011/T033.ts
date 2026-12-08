import { expect } from '../../../support/fixtures.js';
import { readMobileDraft } from '../../../support/expense-entry-011/panel.js';
import type { Request } from '@playwright/test';
import { Then } from '../../../support/fixtures.js';

Then('新增支出其餘欄位保留面板開啟前的值', async ({ page, world }) => {
  expect(await readMobileDraft(page)).toEqual(world.get('expense-entry:beforePanel'));
  expect(world.get<Request[]>('expense-entry:writes')).toHaveLength(0);
});
