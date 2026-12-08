import { expect } from '../../../support/fixtures.js';
import { memberSheet } from '../../../support/expense-entry-011/form.js';
import { readMobileSplit } from '../../../support/expense-entry-011/panel.js';
import { Then } from '../../../support/fixtures.js';

Then('手機分攤面板維持開啟並提示至少選一位分攤者', async ({ page, world }) => {
  const dialog = memberSheet(page, '分攤者');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('alert')).toHaveText(/請(?:至少選擇一位|選擇至少一位)分攤者/);
  await expect(dialog.getByRole('checkbox').first()).toBeEnabled();
  expect(await readMobileSplit(page)).toEqual(world.get('expense-entry:beforePanelSplit'));
});
