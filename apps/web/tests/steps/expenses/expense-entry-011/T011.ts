import { expect } from '../../../support/fixtures.js';
import { fastSplit } from '../../../support/expense-entry-011/form.js';
import { When } from '../../../support/fixtures.js';

When('使用者啟用分攤快選{string}', async ({ page, world }, name: string) => {
  const button = fastSplit(page, name);
  const device = world.get('expense-entry:device');
  if (device === 'mobile') await button.tap();
  else await button.press('Space');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  world.set('expense-entry:lastFastSplit', name);
});
