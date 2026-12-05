import type { Response } from '@playwright/test';
import type { ExactAmount } from '@split-ledger/shared';
import { seedShare } from '../../../../api/tests/support/sharing/share-fixture.js';
import { snapshotSplittingSources } from '../../../../api/tests/support/splitting/expense-fixture.js';
import type { SourceSnapshot } from '../../../../api/tests/support/splitting/types.js';
import type { ExpenseAnalysis } from '../../../src/api/expense-analysis.js';
import { Given, When, Then, expect } from '../../support/fixtures.js';
import { login } from '../../support/browser.js';
import {
  amountInput,
  chooseCurrency,
  dateInput,
  expenseLink,
} from '../../support/expense-helpers.js';
import {
  analysisCard,
  analysisCurrency,
  categoryControl,
} from '../../support/category-analysis/page.js';
import { assertMemberShareDisplay } from '../../support/splitting/expense-share-display-result.js';
import type { BrowserExpense, BrowserSettlement } from '../../support/splitting/fixture.js';
import {
  exactAmount,
  prepareTrip,
  prepareLinkedHistory,
  read,
  ticket,
  waitRead,
  writeExpense,
  type SharedLedger,
} from '../../support/splitting/shared-ledger-fixture.js';

Given('未連結同行者的乙已在日本旅行新增表單填好未分類車票', async ({ page, world, hasTouch }) => {
  const ledger = await prepareTrip(page, world);
  await seedShare(world, ledger.trip, ledger.collaborator);
  const before = await snapshotSplittingSources(world, ledger.trip.id);
  expect(before.expenses).toEqual([]);
  world.set('shared-ledger:before', before);
  await login(page, world, '乙');
  await page.goto(ledger.path + '/expenses/new');
  await page.getByLabel('支出項目', { exact: true }).fill(ticket.item);
  await chooseCurrency(page, ticket.currencyCode);
  await amountInput(page).fill(ticket.amount);
  await dateInput(page).fill('2027/03/11');
  await dateInput(page).press('Tab');
  const payer = page.getByRole('radio', { name: '甲', exact: true });
  if (hasTouch) {
    const alternate = page.getByRole('radio', { name: '小美', exact: true });
    await alternate.tap();
    await expect(alternate).toBeChecked();
  }
  const shares = ['甲', '小美'].map((name) => page.getByRole('checkbox', { name, exact: true }));
  for (const control of [payer, ...shares]) {
    await expect(control).toBeVisible();
    if (hasTouch) {
      if (!(await control.isChecked())) await control.tap();
    } else {
      await control.check();
    }
    await expect(control).toBeChecked();
  }
  await page.getByRole('combobox', { name: /^分類(?:選填)?$/ }).fill('');
  await page.getByRole('option', { name: '未分類', exact: true }).click();
  expect(await snapshotSplittingSources(world, ledger.trip.id)).toEqual(before);
});

When('乙提交已填好的共同支出', async ({ page, world }) => {
  const ledger = world.get<SharedLedger>('shared-ledger:trip');
  const post = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === ledger.apiPath + '/expenses',
  );
  const list = waitRead(page, ledger.apiPath + '/expenses').catch(() => null);
  await page.getByRole('button', { name: '儲存支出', exact: true }).click();
  const saved = await post;
  expect(saved.status()).toBe(201);
  world.set('shared-ledger:save', saved);
  await expect(page).toHaveURL(new RegExp(`${ledger.path}$`));
  const listReply = await list;
  expect(listReply, 'Saving must load the authoritative ledger list').not.toBeNull();
  world.set('shared-ledger:list', listReply!);
});

Then('帳本顯示已保存的 JPY 600 車票', async ({ page, world }) => {
  const { trip, collaborator, ownerMemberId, shareMemberIds } =
    world.get<SharedLedger>('shared-ledger:trip');
  const saved = world.get<Response>('shared-ledger:save');
  const { id } = (await saved.json()) as BrowserExpense;
  const request = saved.request();
  expect(request.headers()['x-operation-id']).toMatch(
    /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i,
  );
  const submitted = request.postDataJSON() as {
    shareMemberIds: string[];
    categoryId?: string | null;
  };
  expect(submitted).toMatchObject({ ...ticket, payerMemberId: ownerMemberId });
  expect([...submitted.shareMemberIds].sort()).toEqual([...shareMemberIds].sort());
  expect(submitted.categoryId ?? null).toBeNull();
  const list = await read<{ items: BrowserExpense[] }>(world.get('shared-ledger:list'));
  expect(list.items.filter(({ item }) => item === ticket.item)).toEqual([
    expect.objectContaining({ id, item: ticket.item, currencyCode: 'JPY', amount: '600' }),
  ]);
  await expect(expenseLink(page, ticket.item)).toHaveCount(1);
  await expect(expenseLink(page, ticket.item).getByText('JPY 600', { exact: true })).toBeVisible();
  const after = await snapshotSplittingSources(world, trip.id);
  expect(after.expenses).toEqual([
    expect.objectContaining({
      id,
      creator_account_id: collaborator.id,
      payer_member_id: ownerMemberId,
      category_id: null,
    }),
  ]);
  expect(after.shares.map(({ expense_id, member_id }) => [expense_id, member_id]).sort()).toEqual(
    shareMemberIds.map((memberId) => [id, memberId]).sort(),
  );
  expect(after.members).toEqual(world.get<SourceSnapshot>('shared-ledger:before').members);
  expect(
    (
      await world.db.query(
        'SELECT linked_member_id FROM trip_shares WHERE trip_id=$1 AND account_id=$2',
        [trip.id, collaborator.id],
      )
    ).rows,
  ).toEqual([{ linked_member_id: null }]);
});

Given('乙已在日本旅行保存一筆由甲代付的共同車票', async ({ page, world }) => {
  const ledger = await prepareTrip(page, world);
  await seedShare(world, ledger.trip, ledger.collaborator);
  const expenseId = await writeExpense(world, ledger, ticket, null, '乙');
  world.set('shared-ledger:expense-id', expenseId);
  const before = await snapshotSplittingSources(world, ledger.trip.id);
  expect(before.expenses).toEqual([
    expect.objectContaining({
      id: expenseId,
      creator_account_id: ledger.collaborator.id,
    }),
  ]);
  expect(before.shares).toHaveLength(2);
  world.set('shared-ledger:before', before);
  await login(page, world, '甲');
  await page.goto(ledger.path);
  await expect(expenseLink(page, ticket.item)).toBeVisible();
});

When('甲開啟該筆車票的支出詳情', async ({ page, world }) => {
  const ledger = world.get<SharedLedger>('shared-ledger:trip');
  const expenseId = world.get<string>('shared-ledger:expense-id');
  const detail = waitRead(page, `${ledger.apiPath}/expenses/${expenseId}`);
  await expenseLink(page, ticket.item).click();
  world.set('shared-ledger:detail', await read(await detail));
  await expect(page).toHaveURL(new RegExp(`${ledger.path}/expenses/${expenseId}$`));
});

Then('車票詳情顯示甲付款及甲與小美各分攤 JPY 300', async ({ page, world }) => {
  const ledger = world.get<SharedLedger>('shared-ledger:trip');
  expect(world.get<unknown>('shared-ledger:detail')).toMatchObject({
    id: world.get('shared-ledger:expense-id'),
    creatorAccountId: ledger.collaborator.id,
    payerMemberId: ledger.ownerMemberId,
    shares: expect.arrayContaining(
      ledger.shareMemberIds.map((memberId) => ({ memberId, amount: exactAmount('300') })),
    ),
  });
  await expect(page.getByText('甲 付款', { exact: true })).toBeVisible();
  await assertMemberShareDisplay(page.locator('main'), ['甲', '小美'], 'JPY 300');
  expect(await snapshotSplittingSources(world, ledger.trip.id)).toEqual(
    world.get('shared-ledger:before'),
  );
});

Given('乙已連結日本旅行的原同行者小美且有既有分攤及還款', async ({ page, world }) => {
  await prepareLinkedHistory(page, world);
});

When('乙開啟日本旅行帳本總覽', async ({ page, world }) => {
  const ledger = world.get<SharedLedger>('shared-ledger:trip');
  const trip = waitRead(page, ledger.apiPath);
  const totals = waitRead(page, ledger.apiPath + '/totals', '?scope=personal').catch(() => null);
  const settlement = waitRead(page, ledger.apiPath + '/settlement').catch(() => null);
  await page.goto(ledger.path);
  expect(await read(await trip)).toMatchObject({
    id: ledger.trip.id,
    access: { role: 'collaborator', linkedMemberId: ledger.companionId },
  });
  await expect(page.getByRole('region', { name: '個人花費摘要' })).toBeVisible();
  const [totalsReply, settlementReply] = await Promise.all([totals, settlement]);
  expect(totalsReply).not.toBeNull();
  expect(settlementReply).not.toBeNull();
  world.set('shared-ledger:totals', await read(totalsReply!));
  world.set('shared-ledger:settlement', await read(settlementReply!));
});

Then('個人花費列出原小美的分幣別份額', async ({ page, world }) => {
  const totals = world.get<{ totals: { currencyCode: string; amount: ExactAmount }[] }>(
    'shared-ledger:totals',
  ).totals;
  const personal = page.getByRole('region', { name: '個人花費摘要' });
  expect(totals).toHaveLength(3);
  for (const [currencyCode, display, expected] of [
    ['JPY', '500', exactAmount('500')],
    ['TWD', '100.00', exactAmount('10000', 2)],
    ['USD', '20.00', exactAmount('2000', 2)],
  ] as const) {
    expect(totals).toContainEqual({ currencyCode, amount: expected });
    const row = personal.getByRole('group', { name: currencyCode, exact: true });
    await expect(row.getByText(display, { exact: true })).toBeVisible();
  }
});

Then('應收應付列出原小美目前應付甲的金額', async ({ page, world }) => {
  const { trip, companionId, ownerMemberId } = world.get<SharedLedger>('shared-ledger:trip');
  const settlement = world.get<BrowserSettlement>('shared-ledger:settlement');
  expect(settlement.arrangements).toHaveLength(2);
  const summary = page.getByRole('region', { name: '應收應付摘要' });
  for (const [currencyCode, display, amount] of [
    ['JPY', '400', exactAmount('400')],
    ['USD', '20', exactAmount('2000', 2)],
  ] as const) {
    expect(settlement.arrangements).toContainEqual(
      expect.objectContaining({
        currencyCode,
        amount,
        debtorMemberId: companionId,
        creditorMemberId: ownerMemberId,
      }),
    );
    const row = summary.getByRole('group', { name: `小美 ${currencyCode}`, exact: true });
    await expect(row.getByText('應付', { exact: true })).toBeVisible();
    await expect(row.getByText(`${currencyCode} -${display}`, { exact: true })).toBeVisible();
  }
  await expect(summary.getByRole('group', { name: '小美 TWD' })).toHaveCount(0);
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('shared-ledger:before'));
});

When('乙開啟日本旅行的分類花費分析', async ({ page, world }) => {
  const ledger = world.get<SharedLedger>('shared-ledger:trip');
  await page.goto(ledger.path);
  const link = page
    .getByRole('region', { name: '個人花費摘要' })
    .getByRole('link', { name: '看分析' });
  await expect(link).toBeVisible();
  const analysis = waitRead(page, ledger.apiPath + '/expense-analysis');
  const [response] = await Promise.all([analysis, link.click()]);
  await expect(page).toHaveURL(new RegExp(`${ledger.path}/analysis$`));
  world.set('shared-ledger:analysis', await read(response));
});

Then('日圓個人分析顯示原小美的交通 JPY 300 與餐飲 JPY 200', async ({ page, world }) => {
  const { trip, companionId } = world.get<SharedLedger>('shared-ledger:trip');
  const analysis = world.get<ExpenseAnalysis & { personalMemberId: string }>(
    'shared-ledger:analysis',
  );
  expect(analysis).toMatchObject({ tripId: trip.id, personalMemberId: companionId });
  const yen = analysis.currencies.find(({ currencyCode }) => currencyCode === 'JPY')!;
  expect(yen.personal.total).toEqual(exactAmount('500'));
  expect(yen.personal.categories).toHaveLength(2);
  const personal = analysisCard(page, '個人');
  await expect(analysisCurrency(page)).toHaveValue('JPY');
  await expect(personal.getByLabel('個人總額')).toHaveText('500');
  for (const [name, value] of [
    ['交通', '300'],
    ['餐飲', '200'],
  ] as const) {
    expect(yen.personal.categories).toContainEqual(
      expect.objectContaining({
        category: expect.objectContaining({ name }),
        amount: exactAmount(value),
      }),
    );
    await expect(
      categoryControl(page, '個人', name).getByText(value, { exact: true }),
    ).toBeVisible();
  }
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(world.get('shared-ledger:before'));
});
