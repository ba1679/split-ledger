import {
  memberTrigger,
  selectedMembers,
  shareGroup,
} from '../../../support/expense-entry-011/form.js';
import { amountInput, dateInput } from '../../../support/expense-helpers.js';
import { When } from '../../../support/fixtures.js';

When('使用者儲存新增支出', async ({ page, world }) => {
  const mobile = world.get('expense-entry:device') === 'mobile';
  const fields = {
    item: await page.getByLabel('支出項目', { exact: true }).inputValue(),
    amount: await amountInput(page).inputValue(),
    currency: await page.getByRole('combobox', { name: '幣別', exact: true }).inputValue(),
    date: await dateInput(page).inputValue(),
    category: await page.getByRole('combobox', { name: /^分類/ }).inputValue(),
    payer: mobile
      ? await memberTrigger(page, '付款人').innerText()
      : await selectedMembers(page, 'radio').evaluateAll((rows) =>
          rows.map((row) => (row as HTMLInputElement).value),
        ),
    shares: mobile
      ? await memberTrigger(page, '分攤者').innerText()
      : await selectedMembers(shareGroup(page), 'checkbox').evaluateAll((rows) =>
          rows.map((row) => (row as HTMLInputElement).value),
        ),
  };
  world.set('expense-entry:beforeSave', fields);
  const save = page.getByRole('button', { name: '儲存支出', exact: true });
  if (mobile) await save.tap();
  else await save.click();
});
