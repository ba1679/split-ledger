import { memberSheet } from '../../../support/expense-entry-011/form.js';
import { When } from '../../../support/fixtures.js';

When('使用者以{string}關閉手機{string}面板', async ({ page, world }, via: string, kind: string) => {
  if (via === 'Escape') await page.keyboard.press('Escape');
  else await memberSheet(page, kind).getByRole('button', { name: '取消', exact: true }).tap();
  world.set('expense-entry:closeInput', via === 'Escape' ? 'keyboard' : 'touch');
});
