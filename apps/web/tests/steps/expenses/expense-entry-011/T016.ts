import { expect } from '../../../support/fixtures.js';
import { amountInput } from '../../../support/expense-helpers.js';
import { Then } from '../../../support/fixtures.js';

Then(
  '新增支出的金額欄保留{string} {string}',
  async ({ page }, currency: string, amount: string) => {
    await expect(page.getByRole('combobox', { name: '幣別', exact: true })).toHaveValue(
      new RegExp(`^${currency}\\b`),
    );
    await expect(amountInput(page)).toHaveValue(amount);
  },
);
