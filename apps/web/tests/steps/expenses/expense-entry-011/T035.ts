import { expect } from '../../../support/fixtures.js';
import { memberName, memberSheet } from '../../../support/expense-entry-011/form.js';
import { Given } from '../../../support/fixtures.js';

Given('手機分攤面板的鍵盤焦點在{string}', async ({ page }, name: string) => {
  const control = memberSheet(page, '分攤者').getByRole('checkbox', { name: memberName(name) });
  for (
    let count = 0;
    count < 8 && !(await control.evaluate((node) => document.activeElement === node));
    count++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(control).toBeFocused();
});
