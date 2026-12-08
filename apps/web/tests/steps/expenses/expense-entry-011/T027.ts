import { expect } from '../../../support/fixtures.js';
import { memberName, memberSheet } from '../../../support/expense-entry-011/form.js';
import { When } from '../../../support/fixtures.js';

When('使用者在手機分攤面板取消勾選{string}', async ({ page }, name: string) => {
  const control = memberSheet(page, '分攤者').getByRole('checkbox', { name: memberName(name) });
  await expect(control).toBeChecked();
  await control.tap();
});
