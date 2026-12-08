import { chooseComplete } from '../../../support/expense-entry-011/form.js';
import { When } from '../../../support/fixtures.js';

When('使用者在手機{string}面板按"完成"', async ({ page, world }, kind: string) => {
  await chooseComplete(page, kind).tap();
  world.set('expense-entry:closeInput', 'touch');
});
