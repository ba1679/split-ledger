import { openExpenseEntryPanel } from '../../../support/expense-entry-011/panel.js';
import { When } from '../../../support/fixtures.js';

When('使用者開啟手機{string}面板', async ({ page, world }, kind: string) => {
  await openExpenseEntryPanel(page, world, kind);
});
