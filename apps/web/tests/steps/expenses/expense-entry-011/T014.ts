import { fillEntryAmount, readEntryAmount } from '../../../support/expense-entry-011/form.js';
import { When } from '../../../support/fixtures.js';

When('使用者將新增支出的金額改為{string}', async ({ page, world }, amount: string) => {
  await fillEntryAmount(page, amount);
  world.set('expense-entry:amountChange', {
    requested: amount,
    visible: await readEntryAmount(page),
  });
});
