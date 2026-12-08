import { randomUUID } from 'node:crypto';
import { callApi, seedIdentity, seedTrip } from '../../../../api/tests/support/seed.js';
import {
  seedPendingInvitation,
  seedShare,
} from '../../../../api/tests/support/sharing/share-fixture.js';
import { login } from '../browser.js';
import { test, expect } from '../fixtures.js';

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`shared expense account and companion controls at ${viewport.width}px`, async ({
    page,
    world,
  }) => {
    await page.setViewportSize(viewport);
    await page.addInitScript(() => localStorage.setItem('split-ledger.interface-language', 'en'));
    await page.goto('/invite#token=' + 'a'.repeat(64));
    const brand = await page.getByRole('link', { name: 'Travel Ledger' }).boundingBox();
    const language = await page.getByRole('button', { name: 'Language: English' }).boundingBox();
    expect(brand).not.toBeNull();
    expect(language).not.toBeNull();
    expect(
      language!.x - brand!.x - brand!.width >= 15 || language!.y - brand!.y - brand!.height >= 11,
    ).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);

    const trip = await seedTrip(world, '共享測試', '甲');
    const collaborator = await seedIdentity(world, '乙');
    await seedShare(world, trip, collaborator);
    await login(page, world, '乙');

    const path = `/trips/${trip.id}`;
    const mobile = viewport.width === 390;
    const splitEveryone = page.getByRole('button', { name: 'Split with everyone', exact: true });
    await page.goto(path + '/expenses/new');
    await expect(splitEveryone).toHaveAttribute('aria-pressed', 'true');
    if (mobile) {
      await expect(page.getByRole('button', { name: 'Payer Choose payer' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'People sharing 甲' })).toBeVisible();
    } else {
      await expect(page.getByRole('radio', { name: '甲', exact: true })).toBeVisible();
      await expect(page.getByRole('radio', { name: '甲', exact: true })).not.toBeChecked();
      await expect(page.getByRole('checkbox', { name: '甲', exact: true })).toBeChecked();
    }
    await page.getByRole('link', { name: 'Claim a companion' }).click();
    await expect(page.getByText(/You can join the split with your Google name/)).toBeVisible();
    const leave = page.getByRole('button', { name: 'Leave shared trip', exact: true });
    await expect(leave).toHaveCSS('padding-left', '16px');
    await expect(leave).toHaveCSS('padding-right', '16px');

    const added = await callApi(world, 'POST', `/api${path}/members`, {
      id: randomUUID(),
      name: '乙',
    });
    expect(added.status()).toBe(201);
    await page.reload();
    await expect(page.getByRole('radio', { name: '乙', exact: true })).toBeVisible();
    await page.goto(path + '/expenses/new');
    await expect(splitEveryone).toHaveAttribute('aria-pressed', 'true');
    if (mobile) {
      await expect(page.getByRole('button', { name: /^People sharing.*乙/ })).toBeVisible();
    } else {
      await expect(page.getByRole('radio', { name: '乙', exact: true })).toBeVisible();
      await expect(page.getByRole('checkbox', { name: '乙', exact: true })).toBeChecked();
    }

    const signOut = page.getByRole('button', { name: 'Sign out', exact: true });
    await expect(signOut).toBeVisible();
    await signOut.click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('button', { name: 'Sign in with Google' })).toBeVisible();
  });
}

for (const [width, english] of [
  [390, true],
  [1440, true],
  [390, false],
] as const) {
  test(`sharing confirmations use translated and separated actions at ${width}px (${english ? 'en' : 'zh'})`, async ({
    page,
    world,
  }) => {
    const trip = await seedTrip(world, '共享測試', '甲');
    const collaborator = await seedIdentity(world, '乙');
    await seedShare(world, trip, { ...collaborator, name: '甲' });
    await world.db.query('UPDATE auth."user" SET name=$1 WHERE id=$2', ['甲', collaborator.id]);
    await seedPendingInvitation(world, trip, await seedIdentity(world, '丙'));
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(
      (locale) => localStorage.setItem('split-ledger.interface-language', locale),
      english ? 'en' : 'zh-Hant',
    );
    await login(page, world, '甲');
    await page.goto(`/trips/${trip.id}/sharing`);

    for (const [trigger, title] of english
      ? [
          ['Revoke invitation', 'Revoke invitation'],
          ['Remove 甲', 'Remove member'],
        ]
      : [
          ['撤回邀請', '撤回邀請'],
          ['移除甲', '移除成員'],
        ]) {
      const opener = page.getByRole('button', { name: trigger, exact: true });
      await opener.click();
      const dialog = page.getByRole('dialog', { name: title, exact: true });
      const cancel = dialog.getByRole('button', { name: english ? 'Cancel' : '取消', exact: true });
      await expect(cancel).toBeVisible();
      await expect(cancel).toBeFocused();
      const first = (await cancel.boundingBox())!;
      const second = (await dialog
        .getByRole('button', { name: title, exact: true })
        .boundingBox())!;
      const description = (await dialog.locator('.dialog-description').boundingBox())!;
      expect(
        Math.abs(second.y - first.y) < 2
          ? second.x - first.x - first.width
          : second.y - first.y - first.height,
      ).toBeGreaterThanOrEqual(11);
      expect(first.y - description.y - description.height).toBeGreaterThanOrEqual(16);
      await cancel.click();
      await expect(dialog).toHaveCount(0);
      await expect(opener).toBeFocused();
    }
    await expect(page.getByText(collaborator.email, { exact: true })).toBeVisible();
    await expect(
      page.getByRole('link', { name: english ? 'Manage companions' : '管理同行者' }),
    ).toHaveAttribute('href', `/trips/${trip.id}/members`);
    const duplicate = await callApi(world, 'POST', `/api/trips/${trip.id}/members`, {
      id: randomUUID(),
      name: '甲',
    });
    expect(duplicate.status()).toBe(409);
  });
}
