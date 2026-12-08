import { expect } from '../../../support/fixtures.js';
import { When } from '../../../support/fixtures.js';

When('使用者在桌機付款人名單選擇{string}', async ({ page, world }, name: string) => {
  expect(world.get('expense-entry:device')).toBe('desktop');
  await page
    .getByRole('group', { name: '誰付款？' })
    .getByRole('radio', { name, exact: true })
    .check();
});
