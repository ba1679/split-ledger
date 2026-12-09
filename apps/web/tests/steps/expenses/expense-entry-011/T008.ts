import { expect } from '../../../support/fixtures.js';
import {
  fastSplit,
  memberTrigger,
  namesIn,
  selectedMembers,
  shareGroup,
} from '../../../support/expense-entry-011/form.js';
import type { ExpenseEntryTrip } from '../../../support/expense-entry-011/trip.js';
import { Then } from '../../../support/fixtures.js';

Then(
  '新增支出的分攤狀態是{string}、分攤者為{string}、每人預覽為{string}',
  async ({ page, world }, mode: string, listed: string, preview: string) => {
    const mobile = world.get('expense-entry:device') === 'mobile';
    const names = namesIn(listed);
    const calculatorOpen =
      mobile && (await page.getByRole('dialog', { name: /加總金額/ }).isVisible());
    for (const key of ['僅付款人', '全員均分']) {
      const control = calculatorOpen
        ? page.locator('form .expense-quick-splits button').filter({ hasText: key })
        : fastSplit(page, key);
      await expect(control).toHaveAttribute('aria-pressed', String(mode === key));
    }
    if (mobile) {
      const trigger = calculatorOpen
        ? page.getByRole('button', { name: /^分攤者/, includeHidden: true })
        : memberTrigger(page, '分攤者');
      if (!names.length) await expect(trigger).toContainText('選擇分攤者');
      else {
        for (const name of ['小安', '小美', '小宇', '小林']) {
          if (names.includes(name)) await expect(trigger).toContainText(name);
          else await expect(trigger).not.toContainText(name);
        }
      }
    } else {
      const { members } = world.get<ExpenseEntryTrip>('expense-entry:trip');
      const expected = names.map((name) => members.get(name)).sort();
      await expect
        .poll(async () =>
          (
            await selectedMembers(shareGroup(page), 'checkbox').evaluateAll((rows) =>
              rows.map((row) => (row as HTMLInputElement).value),
            )
          ).sort(),
        )
        .toEqual(expected);
    }
    const output = page.locator('form .share-preview output');
    if (preview === '無') await expect(output).not.toBeVisible();
    else {
      await expect(output).toHaveText(preview);
      if (mobile)
        await expect(page.locator('form .share-preview')).toContainText(
          new RegExp(`${names.length}\\s*人`),
        );
    }
  },
);
