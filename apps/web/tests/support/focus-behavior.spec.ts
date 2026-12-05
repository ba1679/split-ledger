import { test, expect } from './fixtures.js';
import { login, openExpenseForm } from './browser.js';
import { seedTrip } from '../../../api/tests/support/seed.js';

test.use({ analysisViewport: 'mobile', viewport: { width: 375, height: 812 } });

test('editing keeps a compact field indicator and touch selection leaves no calendar button outline', async ({
  page,
  world,
}) => {
  await login(page, world);
  await openExpenseForm(page, world);
  const field = page.getByRole('textbox', { name: '支出項目', exact: true });
  const date = page.getByRole('textbox', { name: '支出日期', exact: true });
  const opener = page.getByRole('button', { name: '選擇支出日期', exact: true });
  const calendar = page.getByRole('dialog', { name: '選擇支出日期', exact: true });

  await field.tap();
  await expect(field).toBeFocused();
  await expect(field).toHaveCSS('outline-style', 'solid');
  await expect(field).toHaveCSS('outline-width', '2px');
  await expect(field).toHaveCSS('outline-offset', '0px');
  await date.tap();
  await date.fill('2028/02/28');
  await opener.tap();
  const selectedDay = calendar.getByRole('button', { name: /^2028 年 2 月 28 日/ });
  await expect(selectedDay).toBeFocused();
  await expect(selectedDay).toHaveCSS('outline-style', 'none');
  await calendar.getByRole('button', { name: /^2028 年 2 月 29 日/ }).tap();
  await expect(calendar).toBeHidden();
  await expect(date).toHaveValue('2028/02/29');
  await expect(opener).toBeFocused();
  await expect(opener).toHaveCSS('outline-style', 'none');

  await opener.press('Enter');
  const leapDay = calendar.getByRole('button', { name: /^2028 年 2 月 29 日/ });
  await expect(leapDay).toBeFocused();
  await expect(leapDay).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowLeft');
  await expect(selectedDay).toBeFocused();
  await expect(selectedDay).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Escape');
  await expect(opener).toBeFocused();
  await expect(opener).toHaveCSS('outline-style', 'solid');

  const category = page.getByRole('group', { name: '分類選項', exact: true }).getByRole('combobox');
  const options = page.getByRole('listbox', { name: '分類選項', exact: true });
  await page.getByRole('button', { name: '展開分類選單', exact: true }).tap();
  await options.getByRole('option', { name: '未分類', exact: true }).tap();
  await expect(options).toBeHidden();
  await expect(category).toBeFocused();
  await expect(category).toHaveCSS('outline-offset', '0px');
  await page.keyboard.press('ArrowDown');
  await expect(options).toBeVisible();
  await expect(category).toHaveAttribute('aria-activedescendant', /-option-/);
  await page.keyboard.press('Escape');
  await expect(options).toBeHidden();
});

test('trip and language menus retain focus with whichever input method is used', async ({
  page,
  world,
}) => {
  await seedTrip(world, '焦點驗證旅行');
  await login(page, world);
  await page.goto('/trips');

  const trigger = page.getByRole('button', { name: '編輯 焦點驗證旅行' });
  const menu = page.getByRole('menu', { name: '管理旅行' });
  const firstAction = menu.getByRole('menuitem').first();
  await trigger.tap();
  await expect(firstAction).toBeFocused();
  await expect(firstAction).toHaveCSS('outline-style', 'none');
  await page.getByRole('heading', { level: 1 }).tap();
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveCSS('outline-style', 'none');
  await trigger.press('ArrowDown');
  await expect(firstAction).toBeFocused();
  await expect(firstAction).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem').nth(1)).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveCSS('outline-style', 'solid');

  const settings = page.getByRole('button', { name: '全站設定' });
  const settingsDialog = page.getByRole('dialog', { name: '全站設定' });
  const closeSettings = settingsDialog.getByRole('button', { name: '關閉', exact: true });
  await settings.tap();
  await expect(closeSettings).toBeFocused();
  await expect(closeSettings).toHaveCSS('outline-style', 'none');
  const language = page.locator('.language-menu-trigger');
  const current = page.getByRole('menuitemradio', { name: '繁體中文' });
  await language.tap();
  await expect(current).toBeFocused();
  await expect(current).toHaveCSS('outline-style', 'none');
  await current.tap();
  await expect(language).toBeFocused();
  await expect(language).toHaveCSS('outline-style', 'none');
  await language.press('ArrowDown');
  await expect(current).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Escape');
  await expect(language).toBeFocused();
  await expect(language).toHaveCSS('outline-style', 'solid');
  await closeSettings.tap();
  await expect(settingsDialog).toBeHidden();
  await expect(settings).toBeFocused();
  await expect(settings).toHaveCSS('outline-style', 'none');
  await settings.press('Enter');
  await expect(closeSettings).toBeFocused();
  await expect(closeSettings).toHaveCSS('outline-style', 'solid');
  const categories = settingsDialog.getByRole('link', { name: '支出分類' });
  await page.keyboard.press('Tab');
  // Safari's default Tab setting can skip links and move directly to the language button.
  const next = settingsDialog.locator(':focus').and(categories.or(language));
  await expect(next).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Shift+Tab');
  await expect(closeSettings).toBeFocused();
});
