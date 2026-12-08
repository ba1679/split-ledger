import { expect } from '../../../support/fixtures.js';
import { amountInput, dateInput } from '../../../support/expense-helpers.js';
import { fastSplit, memberTrigger, shareGroup } from '../../../support/expense-entry-011/form.js';
import { Then } from '../../../support/fixtures.js';

Then('新增支出依{string}的資訊順序顯示分攤控制', async ({ page }, device: string) => {
  const above = async (
    head: import('@playwright/test').Locator,
    tail: import('@playwright/test').Locator,
  ) => {
    await expect(head).toBeVisible();
    await expect(tail).toBeVisible();
    await expect
      .poll(async () => (await head.boundingBox())!.y < (await tail.boundingBox())!.y)
      .toBe(true);
  };
  if (device === '手機') {
    await expect(memberTrigger(page, '付款人')).toBeInViewport({ ratio: 1 });
    await expect(memberTrigger(page, '分攤者')).toBeInViewport({ ratio: 1 });
    await expect(fastSplit(page, '全員均分')).toBeInViewport({ ratio: 1 });
    await above(amountInput(page), memberTrigger(page, '付款人'));
    await above(memberTrigger(page, '付款人'), memberTrigger(page, '分攤者'));
    await above(memberTrigger(page, '分攤者'), fastSplit(page, '僅付款人'));
    await above(fastSplit(page, '全員均分'), dateInput(page));
  } else {
    const payer = page.getByRole('group', { name: '誰付款？' });
    await above(dateInput(page), payer);
    await above(page.getByRole('combobox', { name: /^分類/ }), payer);
    await above(payer, shareGroup(page));
    await above(fastSplit(page, '僅付款人'), shareGroup(page).getByRole('checkbox').first());
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});
