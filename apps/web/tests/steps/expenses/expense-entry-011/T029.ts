import { expect } from '../../../support/fixtures.js';
import { memberSheet } from '../../../support/expense-entry-011/form.js';
import { readMobileSplit } from '../../../support/expense-entry-011/panel.js';
import { Then } from '../../../support/fixtures.js';

Then('手機面板開啟前的表單選擇尚未被套用新值', async ({ page, world }) => {
  await expect(memberSheet(page, '分攤者')).toBeVisible();
  expect(await readMobileSplit(page)).toEqual(world.get('expense-entry:beforePanelSplit'));
});
