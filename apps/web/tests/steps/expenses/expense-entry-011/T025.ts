import { expect } from '../../../support/fixtures.js';
import { memberSheet, namesIn, setShares } from '../../../support/expense-entry-011/form.js';
import {
  openExpenseEntryPanel,
  readMobileDraft,
  readMobileSplit,
} from '../../../support/expense-entry-011/panel.js';
import { Given } from '../../../support/fixtures.js';

Given(
  '手機分攤面板已用{string}放棄暫選的{string}',
  async ({ page, world }, via: string, listed: string) => {
    const kind = '分攤者';
    await openExpenseEntryPanel(page, world, kind);
    const dialog = memberSheet(page, kind);
    await setShares(dialog, namesIn(listed));
    if (via === 'Escape') await page.keyboard.press('Escape');
    else await dialog.getByRole('button', { name: '取消', exact: true }).tap();
    await expect(dialog).not.toBeVisible();
    expect(await readMobileDraft(page)).toEqual(world.get('expense-entry:beforePanel'));
    expect(await readMobileSplit(page)).toEqual(world.get('expense-entry:beforePanelSplit'));
  },
);
