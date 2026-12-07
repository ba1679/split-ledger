import { memberSheet, namesIn, setShares } from '../../../support/expense-entry-011/form.js';
import { openExpenseEntryPanel } from '../../../support/expense-entry-011/panel.js';
import { Given } from '../../../support/fixtures.js';

Given('手機分攤面板已開啟，暫選{string}', async ({ page, world }, listed: string) => {
  await openExpenseEntryPanel(page, world, '分攤者');
  await setShares(memberSheet(page, '分攤者'), namesIn(listed));
});
