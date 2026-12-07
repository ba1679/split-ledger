import { memberName, memberSheet } from '../../../support/expense-entry-011/form.js';
import { openExpenseEntryPanel } from '../../../support/expense-entry-011/panel.js';
import { Given } from '../../../support/fixtures.js';

Given('手機付款人面板已開啟，暫選{string}', async ({ page, world }, name: string) => {
  await openExpenseEntryPanel(page, world, '付款人');
  await memberSheet(page, '付款人')
    .getByRole('radio', { name: memberName(name) })
    .tap();
});
