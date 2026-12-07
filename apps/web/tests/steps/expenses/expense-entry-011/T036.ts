import { When } from '../../../support/fixtures.js';

When('使用者在手機分攤面板按 Space', async ({ page }) => {
  await page.keyboard.press('Space');
});
