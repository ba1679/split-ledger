import { expect } from '../../../support/fixtures.js';
import {
  memberName,
  memberSheet,
  selectedMembers,
} from '../../../support/expense-entry-011/form.js';
import type { ExpenseEntryTrip } from '../../../support/expense-entry-011/trip.js';
import { Then } from '../../../support/fixtures.js';

Then('手機付款人面板只選取{string}', async ({ page, world }, name: string) => {
  const { members } = world.get<ExpenseEntryTrip>('expense-entry:trip');
  const dialog = memberSheet(page, '付款人');
  const picked = selectedMembers(dialog, 'radio');
  await expect(dialog.getByRole('radio')).toHaveCount(3);
  await expect(dialog.getByRole('radio', { name: '小林', exact: true })).toHaveCount(0);
  await expect(picked).toHaveCount(1);
  await expect(picked).toHaveAccessibleName(memberName(name));
  await expect(picked).toHaveValue(members.get(name)!);
});
