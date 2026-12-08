import { expect } from '../../../support/fixtures.js';
import { shareGroup } from '../../../support/expense-entry-011/form.js';
import { focusAppearance } from '../../../support/expense-entry-011/panel.js';
import { When } from '../../../support/fixtures.js';

When('使用者在桌機分攤名單取消勾選{string}', async ({ page, world }, name: string) => {
  expect(world.get('expense-entry:device')).toBe('desktop');
  const checkbox = shareGroup(page).getByRole('checkbox', { name, exact: true });
  await expect(checkbox).toBeChecked();
  await checkbox.press('Space');
  await expect(checkbox).not.toBeChecked();
  await expect(checkbox).toBeFocused();
  await expect.poll(() => focusAppearance(checkbox)).toEqual({ outline: true, visible: true });
});

When('使用者在桌機分攤名單勾選{string}', async ({ page, world }, name: string) => {
  expect(world.get('expense-entry:device')).toBe('desktop');
  const checkbox = shareGroup(page).getByRole('checkbox', { name, exact: true });
  await expect(checkbox).not.toBeChecked();
  await checkbox.press('Space');
  await expect(checkbox).toBeFocused();
  await expect.poll(() => focusAppearance(checkbox)).toEqual({ outline: true, visible: true });
});
