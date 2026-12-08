import { expect } from '../../../support/fixtures.js';
import { memberSheet } from '../../../support/expense-entry-011/form.js';
import { Then } from '../../../support/fixtures.js';

Then('手機{string}面板開啟且焦點在面板內', async ({ page }, kind: string) => {
  const dialog = memberSheet(page, kind);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole(kind === '付款人' ? 'radio' : 'checkbox')).toHaveCount(3);
  await expect
    .poll(() => dialog.evaluate((node) => node.contains(document.activeElement)))
    .toBe(true);
  expect(
    await dialog.evaluate(
      (node) =>
        node.matches(':modal') ||
        (node.getAttribute('aria-modal') === 'true' &&
          Boolean(document.querySelector('form.expense-form')?.closest('[inert]'))),
    ),
  ).toBe(true);
});
