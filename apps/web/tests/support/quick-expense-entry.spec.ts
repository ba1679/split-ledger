import { randomUUID } from 'node:crypto';
import { seedApprovedClaim } from '../../../api/tests/support/sharing/share-fixture.js';
import { chooseCurrency } from './expense-helpers.js';
import { expect, test } from './fixtures.js';
import { login } from './browser.js';
import { seedQuickExpenseTrip } from '../../../api/tests/support/quick-expense-entry.js';
import { seedExpense } from '../../../api/tests/support/seed.js';

test.describe('013 representative mobile calculator', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('touch and keyboard can operate and restore focus on the calculator', async ({
    page,
    world,
  }, info) => {
    const { trip, owner, collaborator } = await seedQuickExpenseTrip(world, {
      owner: '小安',
      collaborator: '小美',
    });
    const records = [
      ['早餐', '餐飲', 'JPY'],
      ['早餐', '其他', 'TWD'],
      ['車票', '交通', 'USD'],
      ['咖啡', '餐飲', 'JPY'],
      ['門票', '娛樂', 'JPY'],
    ];
    for (const [index, [item, categoryName, currencyCode]] of records.entries()) {
      await seedExpense(world, {
        owner,
        creator: collaborator,
        item: item!,
        categoryName: categoryName!,
        currencyCode: currencyCode!,
        amount: 820,
        createdAt: new Date(Date.UTC(2027, 2, 15, 0, 30 - index)).toISOString(),
      });
    }
    await login(page, world, owner);
    await page.goto(`/trips/${trip.id}`);
    await page.getByRole('link', { name: '記一筆', exact: true }).click();
    const form = page.getByRole('form');
    const amount = form.getByRole('button', { name: '支出金額', exact: true });
    const dialog = page.getByRole('dialog', { name: /加總金額/ });
    const recent = form.getByRole('group', { name: '近期品項' });
    await expect(recent.getByRole('button')).toHaveCount(5);
    await recent.getByRole('button', { name: /^早餐.*餐飲$/ }).tap();
    await page.screenshot({ path: info.outputPath('mobile-entry.png') });

    await amount.focus();
    await page.keyboard.press('Enter');
    await expect(dialog).toBeVisible();
    await expect
      .poll(() => dialog.evaluate((node) => node.contains(document.activeElement)))
      .toBe(true);
    for (const key of ['Tab', 'Shift+Tab']) {
      await page.keyboard.press(key);
      const focus = await dialog.evaluate((node) => {
        const active = document.activeElement;
        if (!(active instanceof HTMLElement) || !node.contains(active)) return null;
        const rect = active.getBoundingClientRect();

        return {
          focusVisible: active.matches(':focus-visible'),
          insideViewport: rect.bottom > 0 && rect.top < window.innerHeight,
        };
      });
      expect(focus).toEqual({ focusVisible: true, insideViewport: true });
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(amount).toBeFocused();

    await amount.tap();
    for (const key of '820+580') {
      await dialog.getByRole('button', { name: key, exact: true }).tap();
    }
    await expect(amount).toContainText('1,400');
    const amountBox = (await amount.boundingBox())!;
    const sheetBox = (await dialog.boundingBox())!;
    expect(amountBox.y + amountBox.height).toBeLessThanOrEqual(sheetBox.y);
    await page.screenshot({ path: info.outputPath('mobile-calculator.png') });
    await dialog.getByRole('button', { name: '完成', exact: true }).tap();
    await expect(dialog).toBeHidden();
    await expect(amount).toBeFocused();
    await expect(amount).toContainText('1,400');

    await amount.focus();
    await page.keyboard.press('Space');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '清除', exact: true }).tap();
    await dialog.getByRole('button', { name: '7', exact: true }).tap();
    await dialog.getByRole('button', { name: '取消', exact: true }).tap();
    await expect(amount).toBeFocused();
    await expect(amount).toContainText('1,400');

    const focusAfterTouch = await amount.evaluate((node) => {
      const style = getComputedStyle(node);

      return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0;
    });
    expect(focusAfterTouch).toBe(false);
  });
});

test.describe('013 quick-entry acceptance journey', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const role of ['owner', 'collaborator'] as const) {
    test(`${role} saves an exact total from shared history`, async ({ page, world }, info) => {
      const { trip, owner, collaborator, shareId } = await seedQuickExpenseTrip(world, {
        owner: '小安',
        collaborator: '小美',
      });
      const memberId = randomUUID();
      await world.db.query(
        "INSERT INTO trip_members(id,owner_id,trip_id,role,name,is_active) VALUES($1,$2,$3,'companion',$4,true)",
        [memberId, trip.owner_id, trip.id, collaborator],
      );
      await seedApprovedClaim(world, trip, shareId, memberId);
      const actor = role === 'owner' ? owner : collaborator;
      const source = await seedExpense(world, {
        owner,
        creator: role === 'owner' ? collaborator : owner,
        item: '早餐',
        categoryName: '餐飲',
        currencyCode: 'JPY',
        amount: 820,
      });
      await seedExpense(world, { owner, item: '車票', currencyCode: 'TWD', amount: 100 });
      const identity = await login(page, world, actor);
      await page.goto(`/trips/${trip.id}`);
      const categoriesReady = Promise.withResolvers<void>();
      if (role === 'collaborator') {
        await page.route('**/expense-category-options', async (route) => {
          await categoriesReady.promise;
          await route.continue();
        });
      }
      await page.getByRole('link', { name: '記一筆', exact: true }).click();
      const form = page.getByRole('form');
      const recentBreakfast = form.getByRole('button', { name: /^早餐.*餐飲$/ });
      if (role === 'collaborator') {
        try {
          await expect(recentBreakfast).toBeDisabled();
        } finally {
          categoriesReady.resolve();
        }
      }
      await recentBreakfast.click();
      await chooseCurrency(page, 'TWD');
      const currency = form.getByRole('combobox', { name: '幣別', exact: true });
      await currency.click();
      await form
        .getByRole('group', { name: '近期幣別' })
        .getByRole('option', { name: /^JPY/ })
        .click();
      await form.getByRole('textbox', { name: '支出金額' }).fill('820 + 580');
      await expect(form.getByText('JPY 1,400', { exact: true })).toBeVisible();
      await expect(form.getByText('JPY 700', { exact: true })).toBeVisible();
      await page.screenshot({ path: info.outputPath(`desktop-${role}.png`) });
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) =>
            r.request().method() === 'POST' && r.url().endsWith(`/api/trips/${trip.id}/expenses`),
        ),
        form.getByRole('button', { name: '儲存支出' }).click(),
      ]);
      expect(response.status()).toBe(201);
      const saved = await response.json();
      expect(saved).toMatchObject({
        item: '早餐',
        currencyCode: 'JPY',
        amount: '1400',
        creatorAccountId: identity.id,
        category: { id: source.category_id, name: '餐飲' },
      });
      expect(saved.shares).toHaveLength(2);
      for (const share of saved.shares) {
        expect(BigInt(share.amount.numerator)).toBe(700n * BigInt(share.amount.denominator));
      }
      const { rows } = await world.db.query(
        'SELECT creator_account_id,amount_minor,category_id FROM expenses WHERE id=$1 AND trip_id=$2',
        [saved.id, trip.id],
      );
      expect(rows).toEqual([
        {
          creator_account_id: identity.id,
          amount_minor: '1400',
          category_id: source.category_id,
        },
      ]);
      const link = page.locator(`a[href="/trips/${trip.id}/expenses/${saved.id}"]`);
      await expect(link).toContainText('JPY 1,400');
    });
  }
});
