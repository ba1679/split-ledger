import { amountInput } from '../../../support/expense-helpers.js';
import { When } from '../../../support/fixtures.js';

When('使用者將新增支出的金額改為{string}', async ({ page, world }, amount: string) => {
  const field = amountInput(page);
  await field.fill(amount === '空白' ? '' : amount);
  world.set('expense-entry:amountChange', { requested: amount, visible: await field.inputValue() });
});
