import { Given } from '../../../support/fixtures.js';
import { fillExpenseEntry } from '../../../support/expense-entry-011/form.js';

Given(
  '新增支出已填{string}、{string}、{string}，付款人為{string}',
  async ({ page, world }, item: string, currency: string, amount: string, payer: string) => {
    await fillExpenseEntry(page, world, item, currency, amount, payer);
  },
);

import {
  chooseComplete,
  fastSplit,
  memberSheet,
  memberTrigger,
  namesIn,
  selectedMembers,
  setShares,
  shareGroup,
} from '../../../support/expense-entry-011/form.js';
import { expect } from '../../../support/fixtures.js';
import type { ExpenseEntryTrip } from '../../../support/expense-entry-011/trip.js';

Given(
  '新增支出的原分攤為{string}，成員為{string}',
  async ({ page, world }, mode: string, listed: string) => {
    const mobile = world.get('expense-entry:device') === 'mobile';
    const names = namesIn(listed);
    if (mode === '全員均分' || mode === '僅付款人') {
      if (mobile) await fastSplit(page, mode).tap();
      else await fastSplit(page, mode).click();
      await expect(fastSplit(page, mode)).toHaveAttribute('aria-pressed', 'true');
    } else if (mode === '待選' && mobile) {
      const viewport = page.viewportSize()!;
      await page.setViewportSize({ width: 1440, height: viewport.height });
      await setShares(shareGroup(page), []);
      await page.setViewportSize(viewport);
    } else if (mode === '自訂' || mode === '待選') {
      if (mobile) {
        await memberTrigger(page, '分攤者').tap();
        await setShares(memberSheet(page, '分攤者'), names);
        await chooseComplete(page, '分攤者').tap();
      } else {
        await setShares(shareGroup(page), names);
      }
    } else if (mode === '預設全員均分') {
      await expect(fastSplit(page, '全員均分')).toHaveAttribute('aria-pressed', 'true');
    }

    if (mobile) {
      const trigger = memberTrigger(page, '分攤者');
      for (const name of names) await expect(trigger).toContainText(name);
      if (!names.length) await expect(trigger).toContainText('選擇分攤者');
    } else {
      const { members } = world.get<ExpenseEntryTrip>('expense-entry:trip');
      const expectedIds = names.map((name) => members.get(name)).sort();
      await expect
        .poll(async () =>
          (
            await selectedMembers(shareGroup(page), 'checkbox').evaluateAll((rows) =>
              rows.map((row) => (row as HTMLInputElement).value),
            )
          ).sort(),
        )
        .toEqual(expectedIds);
    }
  },
);
