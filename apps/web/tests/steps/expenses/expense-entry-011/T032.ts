import { focusAppearance } from '../../../support/expense-entry-011/panel.js';
import { expect } from '../../../support/fixtures.js';
import { memberSheet } from '../../../support/expense-entry-011/form.js';
import type { Locator } from '@playwright/test';
import { Then } from '../../../support/fixtures.js';

Then('手機{string}面板關閉並回焦原觸發列', async ({ page, world }, kind: string) => {
  await expect(memberSheet(page, kind)).not.toBeVisible();
  const trigger = world.get<Locator>('expense-entry:panelTrigger');
  await expect(trigger).toBeFocused();
  const keyboard = world.get('expense-entry:closeInput') === 'keyboard';
  await expect(trigger).toBeInViewport();
  await expect.poll(() => focusAppearance(trigger)).toEqual({ outline: keyboard, visible: true });
});
