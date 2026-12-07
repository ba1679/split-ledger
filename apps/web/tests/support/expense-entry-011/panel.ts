import type { Page } from '@playwright/test';
import { expect, type LedgerWorld } from '../fixtures.js';
import { amountInput, dateInput } from '../expense-helpers.js';
import { memberSheet, memberTrigger } from './form.js';

export async function readMobileDraft(page: Page) {
  return {
    item: await page.getByLabel('支出項目', { exact: true }).inputValue(),
    amount: await amountInput(page).inputValue(),
    date: await dateInput(page).inputValue(),
    currency: await page.getByRole('combobox', { name: '幣別', exact: true }).inputValue(),
    category: await page.getByRole('combobox', { name: /^分類/ }).inputValue(),
    payer: await memberTrigger(page, '付款人').innerText(),
  };
}

export async function readMobileSplit(page: Page) {
  const trigger = page.getByRole('button', { name: /^分攤者(?:$|[：: ])/, includeHidden: true });
  const fast = page.getByRole('button', { name: /^(?:僅付款人|全員均分)$/, includeHidden: true });

  return {
    text: await trigger.innerText(),
    pressed: await fast.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('aria-pressed')),
    ),
    amount: await page.locator('form .share-preview output:not(dialog output)').allTextContents(),
  };
}

export async function openExpenseEntryPanel(page: Page, world: LedgerWorld, kind: string) {
  expect(world.get('expense-entry:device')).toBe('mobile');
  world.set('expense-entry:beforePanel', await readMobileDraft(page));
  world.set('expense-entry:beforePanelSplit', await readMobileSplit(page));
  world.set('expense-entry:panelTrigger', memberTrigger(page, kind));
  await memberTrigger(page, kind).tap();
  await expect(memberSheet(page, kind)).toBeVisible();
}

export async function focusAppearance(locator: import('@playwright/test').Locator) {
  return locator.evaluate((node) => {
    const style = getComputedStyle(node);
    const box = node.getBoundingClientRect();
    const target = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    const label = node.closest('label');

    return {
      outline: style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) > 0,
      visible:
        target === node ||
        node.contains(target) ||
        (label !== null && target?.closest('label') === label),
    };
  });
}
