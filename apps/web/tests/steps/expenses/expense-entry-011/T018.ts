import { expect } from '../../../support/fixtures.js';
import {
  memberTrigger,
  readEntryAmount,
  selectedMembers,
  shareGroup,
} from '../../../support/expense-entry-011/form.js';
import { dateInput } from '../../../support/expense-helpers.js';
import type { Request } from '@playwright/test';
import { Then } from '../../../support/fixtures.js';

Then('新增支出的{string}提示修正並保留草稿', async ({ page, world }, field: string) => {
  const mobile = world.get('expense-entry:device') === 'mobile';
  const payerMissing = field === '付款人';
  const control = mobile
    ? memberTrigger(page, field)
    : payerMissing
      ? page.getByRole('group', { name: '誰付款？' })
      : shareGroup(page);
  const message = payerMissing ? /請選擇付款人。/ : /請至少選擇一位分攤者/;
  await expect(control).toHaveAccessibleDescription(message);
  await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible();
  await expect(page).toHaveURL(/\/expenses\/new$/);
  expect(world.get<Request[]>('expense-entry:writes')).toHaveLength(0);
  const before = world.get<{
    item: string;
    amount: string;
    currency: string;
    date: string;
    category: string;
    payer: string | string[];
    shares: string | string[];
  }>('expense-entry:beforeSave');
  await expect(page.getByLabel('支出項目', { exact: true })).toHaveValue(before.item);
  await expect.poll(() => readEntryAmount(page)).toBe(before.amount);
  await expect(page.getByRole('combobox', { name: '幣別', exact: true })).toHaveValue(
    before.currency,
  );
  await expect(dateInput(page)).toHaveValue(before.date);
  await expect(page.getByRole('combobox', { name: /^分類/ })).toHaveValue(before.category);
  const otherControl = payerMissing ? '分攤者' : '付款人';
  const expected = payerMissing ? before.shares : before.payer;
  if (mobile) await expect.poll(() => memberTrigger(page, otherControl).innerText()).toBe(expected);
  else {
    const selected = payerMissing
      ? selectedMembers(shareGroup(page), 'checkbox')
      : selectedMembers(page, 'radio');
    await expect
      .poll(() =>
        selected.evaluateAll((rows) => rows.map((row) => (row as HTMLInputElement).value)),
      )
      .toEqual(expected);
  }
});
