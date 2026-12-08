import { expenseMemberTrigger, useExpenseSheet } from '../expense-members.js';
import { expect, type Page } from '@playwright/test';
import type { LedgerWorld } from '../../../../api/tests/support/world.js';
import { snapshotSplittingSources } from '../../../../api/tests/support/splitting/expense-fixture.js';
import {
  arrangeSharedExpenseForm,
  sharedExpenseBeforeKey,
  sharedExpenseDraftKey,
  sharedExpensePostsKey,
  type SharedExpenseDraft,
} from './expense-draft.js';
import { readBrowserSplittingSnapshot, type BrowserSplittingSnapshot } from './fixture.js';

export const emptyExpenseSharesPhrase = 'owner 已填共同支出點心但未選任何分攤者';

/** Arrange an invalid sharing selection through the real form, without submitting. */
export async function fillSnackWithoutShares(page: Page, world: LedgerWorld): Promise<void> {
  const form = await arrangeSharedExpenseForm(page, world);
  await form.choosePayer('Alice');
  const mobileViewport = useExpenseSheet(page) ? page.viewportSize() : null;
  if (mobileViewport) await page.setViewportSize({ width: 1440, height: mobileViewport.height });
  await form.chooseShares([]);
  if (mobileViewport) {
    await page.setViewportSize(mobileViewport);
    await expect(expenseMemberTrigger(page, '分攤者')).toContainText('選擇分攤者');
  }
  const draft: SharedExpenseDraft = {
    item: '點心',
    amount: '100',
    currencyCode: 'JPY',
    spentOn: '2027-03-11',
    categoryId: null,
    payerMemberId: world.splitting.ids.members.get('Alice')!,
    shareMemberIds: [],
  };
  world.set(sharedExpenseDraftKey, draft);
  expect(world.get<unknown[]>(sharedExpensePostsKey), 'Given must not submit a draft').toEqual([]);
  const before = world.get<BrowserSplittingSnapshot>(sharedExpenseBeforeKey);
  expect(await snapshotSplittingSources(world)).toEqual(before.sources);
  expect(await readBrowserSplittingSnapshot(world)).toEqual(before);
}
