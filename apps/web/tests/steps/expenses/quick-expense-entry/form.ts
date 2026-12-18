import type { Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { Given, When, Then, expect, type LedgerWorld } from '../../../support/fixtures.js';
import { login, openExpenseForm } from '../../../support/browser.js';
import { amountInput, chooseCurrency } from '../../../support/expense-helpers.js';
import { seedQuickExpenseTrip } from '../../../../../api/tests/support/quick-expense-entry.js';
import { callApi, seedExpense } from '../../../../../api/tests/support/seed.js';
import { snapshotSplittingSources } from '../../../../../api/tests/support/splitting/expense-fixture.js';

async function arrange(world: LedgerWorld, page: Page) {
  const fixture = await seedQuickExpenseTrip(world, { owner: '小安', collaborator: '小美' });
  const { trip, owner, collaborator } = fixture;
  await world.db.query(
    "INSERT INTO trip_members(id,owner_id,trip_id,role,name,is_active) VALUES($1,$2,$3,'companion',$4,true)",
    [randomUUID(), trip.owner_id, trip.id, collaborator],
  );
  world.set('quick-expense:fixture', fixture);
  world.set('browser:expenseFormTrip', trip);
  const writeRequests: string[] = [];
  page.on('request', (request) => {
    if (
      request.method() === 'POST' &&
      new URL(request.url()).pathname === `/api/trips/${trip.id}/expenses`
    ) {
      writeRequests.push(request.url());
    }
  });
  world.set('quick-expense:writes', writeRequests);
  await login(page, world, owner);

  return fixture;
}

Given('小安的手機新增支出已有早餐近期選項及本次草稿', async ({ page, world }) => {
  const { trip, owner, collaborator } = await arrange(world, page);
  const source = await seedExpense(world, {
    tripName: trip.name,
    owner,
    creator: collaborator,
    item: '早餐',
    categoryName: '餐飲',
    amount: 900,
  });

  world.set('quick-expense:breakfast', source);
  world.set('quick-expense:before', await snapshotSplittingSources(world, trip.id));
  await openExpenseForm(page, world);
  await chooseCurrency(page, 'JPY');
  const amount = amountInput(page);
  if (
    (await amount.getAttribute('type')) === 'button' ||
    (await amount.getAttribute('role')) === 'button'
  ) {
    await amount.tap();
    const keypad = page.getByRole('dialog', { name: /加總金額/ });
    for (const digit of ['1', '2', '0']) {
      await keypad.getByRole('button', { name: digit, exact: true }).tap();
    }
    await keypad.getByRole('button', { name: '完成', exact: true }).tap();
  } else {
    await amount.fill('120');
  }
  await expect(page.getByRole('button', { name: /^早餐.*餐飲$/ })).toBeVisible();
});

When('小安選擇近期品項「早餐・餐飲」', async ({ page }) => {
  await page.getByRole('button', { name: /^早餐.*餐飲$/ }).tap();
});

const fixtureOf = (world: LedgerWorld) =>
  world.get<Awaited<ReturnType<typeof arrange>>>('quick-expense:fixture');
const amountButton = (page: Page) => page.getByRole('button', { name: '支出金額', exact: true });
const keypad = (page: Page) => page.getByRole('dialog', { name: /加總金額/ });
const currency = (page: Page) => page.getByRole('combobox', { name: '幣別', exact: true });
const item = (page: Page) => page.getByLabel('支出項目', { exact: true });
const category = (page: Page) => page.getByRole('combobox', { name: /^分類/ });
const save = (page: Page) => page.getByRole('button', { name: '儲存支出', exact: true });
const recentCurrencies = (page: Page) => page.getByRole('group', { name: '近期幣別', exact: true });
const recentItems = (page: Page) => page.getByRole('group', { name: '近期品項', exact: true });

async function remember(world: LedgerWorld) {
  world.set(
    'quick-expense:before',
    await snapshotSplittingSources(world, fixtureOf(world).trip.id),
  );
}

async function unchanged(world: LedgerWorld) {
  expect(world.get<string[]>('quick-expense:writes')).toEqual([]);
  const { trip, owner } = fixtureOf(world);
  const before =
    world.get<Awaited<ReturnType<typeof snapshotSplittingSources>>>('quick-expense:before');
  const response = await callApi(world, 'GET', `/api/trips/${trip.id}/expenses`, undefined, owner);
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).items.map((row: { id: string }) => row.id).sort()).toEqual(
    before.expenses.map((row) => row.id).sort(),
  );
  expect(await snapshotSplittingSources(world, trip.id)).toEqual(before);
}

async function pressKeys(page: Page, keys: string) {
  for (const key of keys) await keypad(page).getByRole('button', { name: key, exact: true }).tap();
}

async function fillAmount(page: Page, value: string) {
  if (await amountButton(page).count()) {
    await amountButton(page).tap();
    await keypad(page).getByRole('button', { name: '清除', exact: true }).tap();
    await pressKeys(page, value);
    await keypad(page).getByRole('button', { name: '完成', exact: true }).tap();
  } else {
    await amountInput(page).fill(value);
  }
}

async function open(world: LedgerWorld, page: Page, code = 'JPY') {
  await remember(world);
  await openExpenseForm(page, world);
  await chooseCurrency(page, code);
}

async function beginCalculation(
  world: LedgerWorld,
  page: Page,
  expression: string,
  original?: string,
) {
  await arrange(world, page);
  await open(world, page);
  if (original) await fillAmount(page, original);
  await expect(amountButton(page), 'Mobile amount control opens calculator').toBeVisible();
  await amountButton(page).tap();
  if (original) await keypad(page).getByRole('button', { name: '清除', exact: true }).tap();
  await pressKeys(page, expression);
}

async function seedRecent(world: LedgerWorld, codes: readonly string[]) {
  const { owner, collaborator, trip } = fixtureOf(world);
  const items = [
    ['早餐', '其他'],
    ['早餐', '餐飲'],
    ['車票', '交通'],
    ['咖啡', '餐飲'],
    ['門票', '娛樂'],
    ['晚餐', '餐飲'],
  ];
  for (const [i, code] of codes.entries()) {
    const [name, classification] = items[i]!;
    await seedExpense(world, {
      tripName: trip.name,
      owner,
      creator: collaborator,
      item: name!,
      categoryName: classification!,
      currencyCode: code,
      amount: 100,
      createdAt: new Date(Date.UTC(2027, 2, 15, 0, 30 - i)).toISOString(),
    });
  }
}

async function assertCurrencies(page: Page, codes: readonly string[]) {
  const options = recentCurrencies(page).getByRole('option');
  await expect(options).toHaveCount(codes.length);
  for (const [i, code] of codes.entries()) await expect(options.nth(i)).toContainText(code);
}

Then('新增草稿顯示早餐及餐飲並保留原金額與人員', async ({ page, world }) => {
  await expect(item(page)).toHaveValue('早餐');
  await expect(category(page)).toHaveValue('餐飲');
  await expect(amountButton(page)).toContainText('120');
  await expect(page.getByRole('button', { name: /付款人.*小安/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /分攤者.*小安.*小美/ })).toBeVisible();
  await unchanged(world);
});

Given('小安的手機新增支出已有近期幣別且預選台幣', async ({ page, world }) => {
  const { trip } = await arrange(world, page);
  const account = world.users.get('小安')!;
  await seedRecent(world, ['JPY', 'USD', 'TWD']);
  await page.addInitScript(
    ({ accountId, tripId }) => {
      localStorage.setItem(`travel-ledger:v1:last-currency:${accountId}:${tripId}`, 'TWD');
    },
    { accountId: account.id, tripId: trip.id },
  );
  await remember(world);
  await openExpenseForm(page, world);
  await expect(currency(page)).toHaveValue(/TWD/);
});
When('小安開啟新增支出的幣別選單', async ({ page }) => currency(page).click());
Then('近期幣別依序置頂且台幣仍為預選', async ({ page, world }) => {
  await assertCurrencies(page, ['JPY', 'USD', 'TWD']);
  await expect(
    recentCurrencies(page).getByRole('option', { name: /TWD/, selected: true }),
  ).toBeVisible();
  await unchanged(world);
});

Given('小安的近期選項讀取會失敗', async ({ page, world }) => {
  const { trip } = await arrange(world, page);
  await remember(world);
  await page.route(`**/api/trips/${trip.id}/recent-expense-options`, (route) =>
    route.fulfill({ status: 503 }),
  );
});
When('小安開啟日本旅行的新增支出', async ({ page, world }) => {
  await openExpenseForm(page, world);
});
Then('新增支出提示近期選項讀取失敗且可手動填寫', async ({ page, world }) => {
  await expect(page.getByText(/無法載入近期/)).toBeVisible();
  for (const field of [item(page), category(page), currency(page), amountButton(page)])
    await expect(field).toBeEnabled();
  await unchanged(world);
});

Given('小安的手機新增支出金額為日圓 120', async ({ page, world }) => {
  await arrange(world, page);
  await open(world, page);
  await fillAmount(page, '120');
});
When('小安啟用新增支出的金額欄', async ({ page }) => amountInput(page).tap());
Then('手機加總鍵盤開啟並帶入日圓 120', async ({ page, world }) => {
  await expect(keypad(page)).toBeVisible();
  await expect(keypad(page)).toContainText('JPY');
  await expect(keypad(page)).toContainText('120');
  await expect(keypad(page).getByRole('button', { name: '+', exact: true })).toBeEnabled();
  await unchanged(world);
});
Given('小安的手機加總鍵盤已輸入「820 +」', async ({ page, world }) =>
  beginCalculation(world, page, '820+'),
);
When('小安在加總鍵盤輸入「580」', async ({ page }) => pressKeys(page, '580'));
Then('手機金額欄顯示日圓 1400 且鍵盤顯示算式「820 + 580」', async ({ page, world }) => {
  await expect(amountButton(page)).toContainText(/1,?400/);
  await expect(keypad(page)).toContainText(/820\s*\+\s*580/);
  await unchanged(world);
});
Given('小安的手機加總鍵盤已有「820 + 580」且兩人均分', async ({ page, world }) =>
  beginCalculation(world, page, '820+580'),
);
When('小安完成手機加總', async ({ page }) =>
  keypad(page).getByRole('button', { name: '完成', exact: true }).tap(),
);
Then('新增支出金額為日圓 1400 且每人預覽為日圓 700', async ({ page, world }) => {
  await expect(keypad(page)).toBeHidden();
  await expect(amountButton(page)).toContainText(/1,?400/);
  await expect(page.getByText(/JPY\s*700/)).toBeVisible();
  await unchanged(world);
});
Given('小安的手機加總鍵盤原金額為日圓 120 且暫算為「820 + 580」', async ({ page, world }) =>
  beginCalculation(world, page, '820+580', '120'),
);
When('小安取消手機加總', async ({ page }) =>
  keypad(page).getByRole('button', { name: '取消', exact: true }).tap(),
);
Then('新增支出恢復日圓 120 及原分攤預覽', async ({ page, world }) => {
  await expect(keypad(page)).toBeHidden();
  await expect(amountButton(page)).toContainText('120');
  await expect(amountButton(page)).toBeFocused();
  await expect(page.getByText(/JPY\s*60\b/)).toBeVisible();
  await unchanged(world);
});
Given('小安的手機新增支出有未完成算式「820 +」', async ({ page, world }) =>
  beginCalculation(world, page, '820+'),
);
When('小安嘗試完成未完成的加總', async ({ page }) =>
  keypad(page).getByRole('button', { name: '完成', exact: true }).tap(),
);
Then('加總提示修正並保留輸入且帳本未新增支出', async ({ page, world }) => {
  await expect(keypad(page)).toContainText(/820\s*\+/);
  await expect(keypad(page).getByRole('alert')).toBeVisible();
  await expect(amountButton(page)).not.toContainText('820');
  await unchanged(world);
});
Given('小安的桌機新增支出選定日圓及兩人均分', async ({ page, world }) => {
  await arrange(world, page);
  await open(world, page);
});
When('小安在桌機金額欄輸入「820 + 580」', async ({ page }) => amountInput(page).fill('820 + 580'));
Then('桌機加總為日圓 1400 且每人預覽為日圓 700', async ({ page, world }) => {
  await expect(page.getByText(/JPY\s*1,?400/)).toBeVisible();
  await expect(page.getByText(/JPY\s*700/)).toBeVisible();
  await expect(keypad(page)).toBeHidden();
  await unchanged(world);
});
Given('小安已確認早餐的日圓加總 1400 及兩人均分', async ({ page, world }) => {
  await arrange(world, page);
  await seedRecent(world, ['JPY', 'JPY']);
  await open(world, page);
  await page.getByRole('button', { name: /^早餐.*餐飲$/ }).tap();
  await fillAmount(page, '820+580');
});

async function saveAndCapture(page: Page, world: LedgerWorld) {
  const { trip } = fixtureOf(world);
  const [response] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().endsWith(`/api/trips/${trip.id}/expenses`) && r.request().method() === 'POST',
    ),
    save(page).click(),
  ]);
  expect(response.status()).toBe(201);
  world.set('quick-expense:saved', await response.json());
  await expect(page).toHaveURL(new RegExp(`/trips/${trip.id}$`));
}

async function savedExpense(
  page: Page,
  world: LedgerWorld,
  name: string,
  amount: string,
  classification: string | null,
) {
  const { trip, owner } = fixtureOf(world);
  const saved = world.get<{ id: string }>('quick-expense:saved');
  const response = await callApi(
    world,
    'GET',
    `/api/trips/${trip.id}/expenses/${saved.id}`,
    undefined,
    owner,
  );
  expect(response.ok()).toBeTruthy();
  const payload = await response.json();
  const { rows: expectedCategories } = await world.db.query<{ id: string }>(
    'SELECT id FROM categories WHERE owner_id=$1 AND name=$2',
    [trip.owner_id, classification],
  );
  expect(payload).toMatchObject({
    item: name,
    amount,
    currencyCode: 'JPY',
    category: classification ? { id: expectedCategories[0]?.id, name: classification } : null,
  });
  const savedLink = page.locator(`a[href="/trips/${trip.id}/expenses/${saved.id}"]`);
  await expect(savedLink).toContainText(name);
  await expect(savedLink).toContainText(new RegExp(amount === '1400' ? '1,?400' : amount));
  const before =
    world.get<Awaited<ReturnType<typeof snapshotSplittingSources>>>('quick-expense:before');
  const after = await snapshotSplittingSources(world, trip.id);
  expect(after.expenses.filter((row) => row.id !== saved.id)).toEqual(before.expenses);
  const [expense] = after.expenses.filter((row) => row.id === saved.id);
  expect(expense).toMatchObject({ amount_minor: amount, currency_code: 'JPY' });
  const { rows } = await world.db.query<{ id: string; name: string }>(
    'SELECT id, name FROM trip_members WHERE trip_id=$1 ORDER BY id',
    [trip.id],
  );
  expect(expense?.payer_member_id).toBe(rows.find((row) => row.name === owner)?.id);
  expect(payload.shares).toHaveLength(rows.length);
  for (const { id } of rows) {
    const share = payload.shares.find((value: { memberId: string }) => value.memberId === id);
    expect(share?.amount.minorUnit).toBe(0);
    expect(BigInt(share.amount.numerator) * BigInt(rows.length)).toBe(
      BigInt(amount) * BigInt(share.amount.denominator),
    );
  }
  expect(
    after.shares
      .filter((row) => row.expense_id === saved.id)
      .map((row) => row.member_id)
      .sort(),
  ).toEqual(rows.map((row) => row.id));
}

When('小安保存已確認的快速支出', async ({ page, world }) => saveAndCapture(page, world));
Then('帳本新增早餐日圓 1400 且保留確認的分類與人員', async ({ page, world }) =>
  savedExpense(page, world, '早餐', '1400', '餐飲'),
);
Given('小安的旅行有六個近期品項組合及四種幣別', async ({ page, world }) => {
  const { owner } = await arrange(world, page);
  await seedRecent(world, ['JPY', 'TWD', 'USD', 'EUR', 'JPY', 'TWD']);
  await seedExpense(world, { owner, tripName: '台南旅行', item: '跨旅費', amount: 100 });
  await remember(world);
});
Then('近期品項顯示最近五組並區分早餐的兩種分類', async ({ page, world }) => {
  await expect(recentItems(page).getByRole('button')).toHaveText([
    /早餐.*其他/,
    /早餐.*餐飲/,
    /車票.*交通/,
    /咖啡.*餐飲/,
    /門票.*娛樂/,
  ]);
  await unchanged(world);
});
Given('小安的幣別選單已有三種近期幣別且歐元未置頂', async ({ page, world }) => {
  await arrange(world, page);
  await seedRecent(world, ['JPY', 'TWD', 'USD', 'EUR']);
  await open(world, page);
  await currency(page).click();
  await assertCurrencies(page, ['JPY', 'TWD', 'USD']);
});
When('小安在新增支出的幣別選單搜尋「EUR」', async ({ page }) => currency(page).fill('EUR'));
Then('幣別搜尋結果提供可選歐元', async ({ page, world }) => {
  await expect(page.getByRole('option', { name: /EUR/ })).toBeEnabled();
  await unchanged(world);
});
Given('小安在空旅行手動填妥日圓 120 車票', async ({ page, world }) => {
  await arrange(world, page);
  await open(world, page);
  await expect(recentItems(page)).toBeHidden();
  await item(page).fill('車票');
  await fillAmount(page, '120');
});
When('小安保存已填妥的車票', async ({ page, world }) => saveAndCapture(page, world));
Then('空旅行新增日圓 120 車票', async ({ page, world }) =>
  savedExpense(page, world, '車票', '120', null),
);
Given('小安已將美元 12.50 草稿切換至日圓', async ({ page, world }) => {
  await arrange(world, page);
  await open(world, page, 'USD');
  await item(page).fill('車票');
  await amountInput(page).fill('12.50');
  await chooseCurrency(page, 'JPY');
});
When('小安嘗試保存精度不相容的支出', async ({ page }) => save(page).click());
Then('金額提示精度修正且未新增支出', async ({ page, world }) => {
  await expect(amountInput(page)).toHaveValue('12.50');
  await expect(amountInput(page)).toHaveAttribute('aria-invalid', 'true');
  await expect(amountInput(page)).toHaveAccessibleDescription(/請輸入.*金額|金額.*不符/);
  await unchanged(world);
});
Given('小安的四幣別旅行已開啟新增支出', async ({ page, world }) => {
  await arrange(world, page);
  await seedRecent(world, ['JPY', 'TWD', 'USD', 'EUR']);
  await open(world, page);
});
When('小安開啟有四種近期幣別的選單', async ({ page }) => currency(page).click());
Then('幣別選單只置頂最近三種幣別', async ({ page, world }) => {
  await assertCurrencies(page, ['JPY', 'TWD', 'USD']);
  await unchanged(world);
});
Then('手機暫算的每人預覽為日圓 700', async ({ page, world }) => {
  await expect(keypad(page)).toBeVisible();
  await expect(keypad(page).getByText(/JPY\s*700/)).toBeVisible();
  await unchanged(world);
});
