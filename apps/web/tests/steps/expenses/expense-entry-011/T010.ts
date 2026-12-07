import { expect } from '../../../support/fixtures.js';
import { fastSplit } from '../../../support/expense-entry-011/form.js';
import type { Request } from '@playwright/test';
import { Then } from '../../../support/fixtures.js';

Then('新增支出的{string}快選為{string}', async ({ page, world }, name: string, state: string) => {
  const button = fastSplit(page, name);
  if (state === '不可用') {
    await expect(button).toBeDisabled();
    expect(await button.evaluate((node) => node.matches('button:disabled'))).toBe(true);
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(world.get<Request[]>('expense-entry:writes')).toHaveLength(0);
  } else await expect(button).toBeEnabled();
});
