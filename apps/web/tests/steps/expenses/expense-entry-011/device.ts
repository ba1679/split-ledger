import { Given, expect } from '../../../support/fixtures.js';
import {
  expenseEntryDevice,
  expenseEntryViewport,
} from '../../../support/expense-entry-011/device.js';

Given(
  '使用{string}的新增支出操作環境',
  async ({ page, world, hasTouch, $testInfo }, deviceLabel: string) => {
    const device = expenseEntryDevice($testInfo);
    expect(deviceLabel).toBe(device === 'mobile' ? '手機' : '桌機');
    expect(device).toBeDefined();
    expect(page.viewportSize()).toEqual(expenseEntryViewport[device!]);
    expect(hasTouch).toBe(device === 'mobile');
    if (hasTouch) {
      // WebKit's desktop engine can deliver emulated touch while reporting zero maxTouchPoints.
      await page.evaluate(() => {
        window.addEventListener(
          'touchstart',
          (event) => {
            if (event.isTrusted) document.documentElement.dataset.touchVerified = 'true';
          },
          { once: true },
        );
      });
      await page.touchscreen.tap(24, 24);
      await expect(page.locator('html')).toHaveAttribute('data-touch-verified', 'true');
    }
    world.set('expense-entry:device', device);
  },
);
