import { join } from 'node:path';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { callApi } from '../../../../api/tests/support/seed.js';
import { login } from '../browser.js';
import { expect, test } from '../fixtures.js';
import { mockAmyPhoto, prepareMobileSettlement } from './shared-ledger-fixture.js';

test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

function screenshot(page: Page, info: TestInfo, frame: string) {
  const evidence = process.env.PLAN_012_SCREENS;

  return page.screenshot({
    path: evidence ? join(evidence, `${frame}.png`) : info.outputPath(`${frame}.png`),
    animations: 'disabled',
  });
}

for (const arrangement of ['單筆', '多筆'] as const) {
  test(`mobile payment evidence – ${arrangement}`, async ({ page, world }, info) => {
    const ledger = await prepareMobileSettlement(world, arrangement, false);
    await mockAmyPhoto(page);
    await login(page, world, 'Bob');
    await page.goto(ledger.path);
    const row = page.getByRole('group', { name: 'Bob JPY', exact: true });
    const entry = row.getByRole('link').or(row.getByRole('button'));
    const recipient = page.getByRole('group', { name: 'Amy JPY', exact: true });
    const photo = recipient.locator('img');
    await expect
      .poll(() =>
        photo.evaluate((image) => image instanceof HTMLImageElement && image.naturalWidth),
      )
      .toBeGreaterThan(0);
    for (const column of ['.ledger-member-name', '.muted', 'strong']) {
      const payerBox = (await row.locator(column).boundingBox())!;
      const recipientBox = (await recipient.locator(column).boundingBox())!;
      expect(payerBox.x).toBeCloseTo(recipientBox.x, 0);
      expect(payerBox.width).toBeCloseTo(recipientBox.width, 0);
    }
    await entry.scrollIntoViewIfNeeded();
    await screenshot(page, info, arrangement === '單筆' ? 'w3E9ZH' : 'dScfH');
    await page.evaluate(() => {
      function recordTouch(event: TouchEvent | PointerEvent) {
        if (event.isTrusted && (!('pointerType' in event) || event.pointerType === 'touch'))
          document.documentElement.dataset.testTouch = 'trusted';
      }

      document.addEventListener('touchstart', recordTouch, { once: true });
      document.addEventListener('pointerdown', recordTouch, { once: true });
    });
    await entry.tap();
    await expect(page.locator('html')).toHaveAttribute('data-test-touch', 'trusted');

    if (arrangement === '多筆') {
      const panel = page.getByRole('dialog', { name: '選擇收款人' });
      await expect(panel).toBeVisible();
      await screenshot(page, info, 'YUvjU');
      await panel.getByRole('button', { name: '取消', exact: true }).tap();
      await expect(panel).toBeHidden();
      await expect(entry).toBeFocused();
      await expect(entry).toHaveAttribute('data-pointer-focus', '');
      await entry.tap();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await expect(panel.locator(':focus')).toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(entry).toBeFocused();
      await entry.tap();
      await panel.getByRole('link', { name: /Amy/u }).tap();
    }

    const amount = page.getByLabel('實付金額', { exact: true });
    await expect(amount).toHaveValue(arrangement === '單筆' ? '12000' : '8000');
    await amount.tap();
    await amount.press('ControlOrMeta+A');
    await amount.pressSequentially('5000');
    await expect(amount).toBeFocused();
    await expect(page.getByText('預計尚欠 Amy', { exact: true })).toBeVisible();
    await expect(
      page.getByText(arrangement === '單筆' ? 'JPY 7,000' : 'JPY 3,000', { exact: true }),
    ).toBeVisible();
    await screenshot(page, info, arrangement === '單筆' ? 'j0qHi' : 'Pgf5H');
  });
}

test('mobile partial payment replaces the draft during save and after confirmation', async ({
  page,
  world,
}, info) => {
  const ledger = await prepareMobileSettlement(world, '多筆');
  await login(page, world, 'Bob');
  await page.goto(ledger.path);
  await page.getByRole('group', { name: 'Bob JPY', exact: true }).getByRole('button').tap();
  await page.getByRole('dialog', { name: '選擇收款人' }).getByRole('link', { name: /Amy/u }).tap();
  await page.getByLabel('實付金額', { exact: true }).fill('5000');
  await expect(page.getByText('預計尚欠 Amy', { exact: true })).toBeVisible();
  const submit = page.getByRole('button', { name: '記錄部分還款', exact: true });
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route(`**${ledger.apiPath}/settlements`, async (route) => {
    await promise;
    await route.continue();
  });
  try {
    await submit.tap();
    await expect(submit).toHaveAttribute('aria-busy', 'true');
    await expect(page.getByText('預計尚欠 Amy', { exact: true })).toBeHidden();
    await screenshot(page, info, 'payment-saving');
  } finally {
    resolve();
  }
  await expect(page.getByRole('status').filter({ hasText: '已記錄部分還款' })).toContainText(
    '尚欠 JPY 3,000',
  );
  await expect(page.getByText('預計尚欠 Amy', { exact: true })).toBeHidden();
  await screenshot(page, info, 'payment-saved');
});

test('inactive payment parties stay in balances and do not count as settlement choices', async ({
  page,
  world,
}) => {
  const ledger = await prepareMobileSettlement(world, '多筆');
  const retired = await callApi(
    world,
    'PATCH',
    `${ledger.apiPath}/members/${ledger.memberIds.Dana}`,
    { isActive: false },
    'Amy',
  );
  expect(retired.status()).toBe(200);
  await login(page, world, 'Amy');
  await page.goto(ledger.path);

  for (const [name, balance] of [
    ['Bob USD', 'USD -50'],
    ['Dana EUR', 'EUR -10'],
  ] as const) {
    const row = page.getByRole('group', { name, exact: true });
    await expect(row).toContainText(balance);
    await expect(row.getByRole('link').or(row.getByRole('button'))).toHaveCount(0);
  }

  const yen = page.getByRole('group', { name: 'Bob JPY', exact: true });
  await expect(yen).toContainText('JPY -12,000');
  await yen.getByRole('link').tap();
  await expect(page.getByRole('heading', { name: 'Bob 付款給 Amy' })).toBeVisible();
  await expect(page.getByLabel('實付金額', { exact: true })).toHaveValue('8000');
});

async function expectAmountBeforeArrow(entry: Locator, amount: string) {
  const value = entry.locator('strong');
  await expect(value).toHaveText(amount);
  const { amountRight, arrowLeft } = await value.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const arrow = element.nextElementSibling!;

    return {
      amountRight: range.getBoundingClientRect().right,
      arrowLeft: arrow.getBoundingClientRect().left,
    };
  });
  expect(amountRight).toBeLessThanOrEqual(arrowLeft);
}

test('large exact amounts fit through the payment flow at 320px', async ({ page, world }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const ledger = await prepareMobileSettlement(world, '多筆', false, '9223372036854771807');
  await login(page, world, 'Bob');
  await page.goto(ledger.path);

  const entry = page.getByRole('group', { name: 'Bob JPY', exact: true }).getByRole('button');
  await expectAmountBeforeArrow(entry, 'JPY -9,223,372,036,854,775,807');
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await entry.focus();
  await entry.press('Space');

  const panel = page.getByRole('dialog', { name: '選擇收款人' });
  const option = panel.getByRole('link', { name: /Amy/u });
  await expectAmountBeforeArrow(option, 'JPY 9,223,372,036,854,771,807');
  expect(await panel.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
  await page.keyboard.press('Shift+Tab');
  await expect(panel.locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(entry).toBeFocused();
  await expect(entry).toBeInViewport();

  await entry.tap();
  await option.tap();
  const paid = page.getByLabel('實付金額', { exact: true });
  await expect(paid).toHaveValue('9223372036854771807');
  await expect(page.getByRole('region', { name: '這筆安排的應付金額' })).toContainText(
    'JPY 9,223,372,036,854,771,807',
  );
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await paid.tap();
  await paid.fill('5000');
  await expect(paid).toBeFocused();
  await expect(page.getByText('JPY 9,223,372,036,854,766,807', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});
