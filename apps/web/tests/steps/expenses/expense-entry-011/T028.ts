import { expect } from '../../../support/fixtures.js';
import { memberSheet, namesIn, selectedMembers } from '../../../support/expense-entry-011/form.js';
import type { ExpenseEntryTrip } from '../../../support/expense-entry-011/trip.js';
import { Then } from '../../../support/fixtures.js';

Then(
  '手機分攤面板暫選{string}，每人預覽為{string}',
  async ({ page, world }, listed: string, preview: string) => {
    const dialog = memberSheet(page, '分攤者');
    const names = namesIn(listed);
    const { members } = world.get<ExpenseEntryTrip>('expense-entry:trip');
    await expect(dialog.getByRole('checkbox')).toHaveCount(3);
    await expect(dialog.getByRole('checkbox', { name: '小林' })).toHaveCount(0);
    await expect
      .poll(async () =>
        (
          await selectedMembers(dialog, 'checkbox').evaluateAll((rows) =>
            rows.map((row) => (row as HTMLInputElement).value),
          )
        ).sort(),
      )
      .toEqual(names.map((name) => members.get(name)).sort());
    await expect(dialog.getByText(new RegExp(`${names.length}\\s*人`))).toBeVisible();
    const output = dialog.locator('output');
    if (preview === '無') await expect(output).not.toBeVisible();
    else {
      await expect(output).toHaveText(preview);
      await expect(output.and(dialog.getByRole('status'))).toContainText(preview);
    }
  },
);
