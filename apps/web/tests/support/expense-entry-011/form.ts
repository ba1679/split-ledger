import type { Page } from '@playwright/test';
import { type LedgerWorld, expect } from '../fixtures.js';
import { chooseCurrency, dateInput, fillEntryAmount } from '../expense-helpers.js';

export { fillEntryAmount, readEntryAmount } from '../expense-helpers.js';
import { openExpenseForm } from '../browser.js';

export const memberTrigger = (page: Page, kind: string) =>
  page.getByRole('button', { name: new RegExp(`^${kind}(?:$|[：: ])`) });

export const memberName = (name: string) => new RegExp(`^${name}(?:\\s*[（(]我[）)])?$`);

export const memberSheet = (page: Page, kind: string) =>
  page.getByRole('dialog', { name: `選擇${kind}`, exact: true });

export const chooseComplete = (page: Page, kind: string) =>
  memberSheet(page, kind).getByRole('button', { name: '完成', exact: true });

export async function fillExpenseEntry(
  page: Page,
  world: LedgerWorld,
  item: string,
  currency: string,
  amount: string,
  payer: string,
) {
  await openExpenseForm(page, world);
  const itemInput = page.getByLabel('支出項目', { exact: true });
  await itemInput.fill(item);
  await chooseCurrency(page, currency);
  if (amount !== '空白') await fillEntryAmount(page, amount);
  await dateInput(page).fill('2027/03/11');
  await dateInput(page).press('Tab');

  const category = page.getByRole('combobox', { name: /^分類(?:選填)?$/ });
  await category.fill('');
  await page.getByRole('option', { name: '未分類', exact: true }).click();
  if (payer !== '待選') {
    if (world.get('expense-entry:device') === 'mobile') {
      const trigger = memberTrigger(page, '付款人');

      await expect(trigger, '手機付款人摘要須有可操作入口').toBeVisible();
      if (!(await trigger.innerText()).includes(payer)) {
        await trigger.tap();
        await memberSheet(page, '付款人')
          .getByRole('radio', { name: memberName(payer) })
          .tap();
        await chooseComplete(page, '付款人').tap();
      }
    } else {
      await page.getByRole('radio', { name: payer, exact: true }).check();
    }
  }

  world.set('expense-entry:fieldsBefore', {
    item,
    currency,
    amount: amount === '空白' ? '' : amount,
    date: await dateInput(page).inputValue(),
    category: await category.inputValue(),
  });
}

export const fastSplit = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

export const selectedMembers = (
  scope: Page | import('@playwright/test').Locator,
  role: 'radio' | 'checkbox',
) => scope.getByRole(role, { checked: true });

export const namesIn = (text: string) => (text === '無' ? [] : text.split('、'));

export const shareGroup = (page: Page) =>
  page.getByRole('group', { name: '誰一起平均分攤？', exact: true });

export async function setShares(
  scope: Page | import('@playwright/test').Locator,
  chosen: readonly string[],
) {
  for (const name of ['小安', '小美', '小宇']) {
    await scope.getByRole('checkbox', { name: memberName(name) }).setChecked(chosen.includes(name));
  }
}
