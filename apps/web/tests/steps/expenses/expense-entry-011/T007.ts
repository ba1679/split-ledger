import { expect } from '../../../support/fixtures.js';
import { memberTrigger } from '../../../support/expense-entry-011/form.js';
import type { ExpenseEntryTrip } from '../../../support/expense-entry-011/trip.js';
import { Then } from '../../../support/fixtures.js';

Then('新增支出顯示付款人為{string}', async ({ page, world }, name: string) => {
  if (world.get('expense-entry:device') === 'mobile') {
    await expect(memberTrigger(page, '付款人')).toContainText(
      name === '待選' ? '選擇付款人' : name,
    );
  } else {
    const active = page
      .getByRole('group', { name: '誰付款？' })
      .getByRole('radio', { checked: true });
    if (name === '待選') await expect(active).toHaveCount(0);
    else {
      await expect(active).toHaveCount(1);
      const { members } = world.get<ExpenseEntryTrip>('expense-entry:trip');
      await expect(active).toHaveValue(members.get(name)!);
      await expect(active).toHaveAccessibleName(name);
    }
  }
});
