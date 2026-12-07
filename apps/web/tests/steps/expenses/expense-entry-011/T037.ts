import { focusAppearance } from '../../../support/expense-entry-011/panel.js';
import { expect } from '../../../support/fixtures.js';
import { memberName, memberSheet } from '../../../support/expense-entry-011/form.js';
import { Then } from '../../../support/fixtures.js';

Then('手機分攤面板的鍵盤焦點仍在{string}且可見', async ({ page }, name: string) => {
  const control = memberSheet(page, '分攤者').getByRole('checkbox', { name: memberName(name) });
  await expect(control).toBeFocused();
  await expect(control).toBeInViewport();
  await expect.poll(() => focusAppearance(control)).toEqual({ outline: true, visible: true });
});
