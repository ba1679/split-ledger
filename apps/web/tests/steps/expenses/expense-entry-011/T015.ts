import { chooseCurrency } from '../../../support/expense-helpers.js';
import { When } from '../../../support/fixtures.js';

When('使用者將新增支出的幣別切換為{string}', async ({ page, world }, currency: string) => {
  await chooseCurrency(page, currency);
  world.set('expense-entry:currencyChange', currency);
});
