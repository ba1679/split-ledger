import { test, expect } from '../../../../apps/web/tests/support/fixtures.js';
import { seedExpenseEntryTrip } from '../../../../apps/web/tests/support/expense-entry-011/trip.js';
import { login } from '../../../../apps/web/tests/support/browser.js';
import path from 'node:path';

test('capture current create screen', async ({ page, world }) => {
  const fixture = await seedExpenseEntryTrip(world, '擁有者');
  await login(page, world, fixture.actor);
  for (const [name, width, height] of [['mobile',390,844],['desktop',1440,900]] as const) {
    await page.setViewportSize({width,height});
    await page.goto(`/trips/${fixture.trip.id}/expenses/new`);
    await expect(page.getByText('支出項目', {exact:true})).toBeVisible();
    await expect(page.getByRole('button', {name:'全員均分'}).first()).toBeVisible();
    await page.screenshot({ path: path.resolve(`specs/plans/013-quick-expense-entry/ui/evidence/current-${name}.png`) });
  }
});
