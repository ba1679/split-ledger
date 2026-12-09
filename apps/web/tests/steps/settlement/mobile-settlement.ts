import type {
  PartialArrangementPayment,
  SettleArrangementRequest,
} from '../../../src/features/settlement/types.js';
import type { Locator, Page } from '@playwright/test';
import { callApi } from '../../../../api/tests/support/seed.js';
import { login } from '../../support/browser.js';
import { Given, When, Then, expect } from '../../support/fixtures.js';
import {
  amyPhotoUrl,
  exactAmount,
  mockAmyPhoto,
  prepareMobileSettlement,
  readMobileSettlement,
} from '../../support/splitting/shared-ledger-fixture.js';

type Actor = 'Amy' | 'Bob' | 'Carol';
type MobileLedger = Awaited<ReturnType<typeof prepareMobileSettlement>> & { actor: Actor };
const ledgerKey = 'mobile-settlement:ledger';

Given(
  '旅伴 {string} 的旅行有 {string} 日圓付款',
  async ({ page, world }, actor: Actor, arrangement: '單筆' | '多筆') => {
    expect(['Amy', 'Bob', 'Carol']).toContain(actor);
    expect(['單筆', '多筆']).toContain(arrangement);
    const fixture = await prepareMobileSettlement(world, arrangement);
    const { apiPath, memberIds, before } = fixture;
    const asActor = await readMobileSettlement(world, apiPath, actor);
    expect(asActor).toEqual(before);
    expect(asActor.repayments).toEqual([]);
    expect(asActor.settlement.simplifyDebts).toBe(false);

    const memberResponse = await callApi(world, 'GET', apiPath + '/members', undefined, actor);
    expect(memberResponse.status()).toBe(200);
    const { items } = (await memberResponse.json()) as { items: { id: string; name: string }[] };
    expect(Object.fromEntries(items.map(({ id, name }) => [name, id]))).toEqual(memberIds);

    const rows = asActor.settlement.arrangements;
    expect(rows).toHaveLength(arrangement === '單筆' ? 3 : 4);
    expect(rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          debtorMemberId: memberIds.Bob,
          creditorMemberId: memberIds.Amy,
          currencyCode: 'JPY',
          amount: exactAmount(arrangement === '單筆' ? '12000' : '8000'),
        }),
        expect.objectContaining({
          debtorMemberId: memberIds.Bob,
          creditorMemberId: memberIds.Dana,
          currencyCode: 'USD',
          amount: exactAmount('5000', 2),
        }),
        expect.objectContaining({
          debtorMemberId: memberIds.Dana,
          creditorMemberId: memberIds.Amy,
          currencyCode: 'EUR',
          amount: exactAmount('1000', 2),
        }),
      ]),
    );
    if (arrangement === '多筆') {
      expect(rows).toContainEqual(
        expect.objectContaining({
          debtorMemberId: memberIds.Bob,
          creditorMemberId: memberIds.Dana,
          currencyCode: 'JPY',
          amount: exactAmount('4000'),
        }),
      );
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, world, actor);
    const ledger: MobileLedger = { ...fixture, actor };
    world.set(ledgerKey, ledger);
  },
);

async function openOverview(page: Page, ledger: MobileLedger) {
  await page.goto(ledger.path);
  const summary = page.getByRole('region', { name: '應收應付摘要', exact: true });
  await expect(summary).toBeVisible();
  if (ledger.actor !== 'Carol') {
    await expect(summary.getByRole('group', { name: 'Bob JPY', exact: true })).toBeVisible();
  }
}

Given('已開啟該旅行的手機總覽', async ({ page, world }) => {
  await openOverview(page, world.get<MobileLedger>(ledgerKey));
});

function bobYenEntry(page: Page) {
  return paymentControls(page.getByRole('group', { name: 'Bob JPY', exact: true }));
}

When('從總覽開啟 Bob 的日圓付款', async ({ page }) => {
  const entry = bobYenEntry(page);
  await expect(entry).toBeVisible();
  await entry.tap();
});

function bobYenArrangement(ledger: MobileLedger, recipient: 'Amy' | 'Dana') {
  const { before, memberIds } = ledger;
  const arrangement = before.settlement.arrangements.find(
    ({ debtorMemberId, creditorMemberId, currencyCode }) =>
      debtorMemberId === memberIds.Bob &&
      creditorMemberId === memberIds[recipient] &&
      currencyCode === 'JPY',
  );
  expect(arrangement, `Bob owes ${recipient} in JPY`).toBeDefined();

  return arrangement!;
}

function paymentForm(page: Page) {
  return page.getByRole('region', { name: '結清表單', exact: true });
}

function recipientDialog(page: Page) {
  return page.getByRole('dialog', { name: '選擇收款人', exact: true });
}

function yen(amount: number) {
  return `JPY ${amount.toLocaleString('en-US')}`;
}

function yenDue(amount: number) {
  return new RegExp(`^(?:JPY ${amount}|${yen(amount)})$`, 'u');
}

function payerAndRecipient(recipient: 'Amy' | 'Dana') {
  return new RegExp(`^Bob (?:→|付款給) ${recipient}$`, 'u');
}

Then(
  '顯示 Bob 付給 {string} 的表單並預填 JPY {int}',
  async ({ page, world }, recipient: 'Amy' | 'Dana', amount: number) => {
    const ledger = world.get<MobileLedger>(ledgerKey);
    const selected = bobYenArrangement(ledger, recipient);
    expect(selected.amount).toEqual(exactAmount(String(amount)));
    await expect(page).toHaveURL(
      (url) =>
        url.pathname === ledger.path + '/settlements/new' &&
        url.searchParams.get('arrangementKey') === selected.key,
    );
    await expect(recipientDialog(page)).toBeHidden();
    const form = paymentForm(page);
    const due = form.getByRole('region', { name: '這筆安排的應付金額', exact: true });
    await expect(due.getByRole('heading', { name: payerAndRecipient(recipient) })).toBeVisible();
    await expect(due.getByText(yenDue(amount))).toBeVisible();
    const input = form.getByLabel('實付金額', { exact: true });
    await expect(input).toHaveValue(String(amount));
    await expect(input).toBeEditable();
  },
);

function recipientOption(page: Page, name: 'Amy' | 'Dana') {
  return paymentControls(recipientDialog(page), new RegExp(`\\b${name}\\b`, 'u'));
}

Then('收款人面板只列出當前日圓安排', async ({ page, world }) => {
  const { before, memberIds } = world.get<MobileLedger>(ledgerKey);
  const current = before.settlement.arrangements.filter(
    ({ debtorMemberId, currencyCode }) =>
      debtorMemberId === memberIds.Bob && currencyCode === 'JPY',
  );
  const panel = recipientDialog(page);
  await expect(panel).toBeVisible();
  await expect(paymentControls(panel, /\b(?:JPY|USD|EUR)\b/u)).toHaveCount(current.length);
  for (const name of ['Amy', 'Dana'] as const) {
    const arrangement = current.find(
      ({ creditorMemberId }) => creditorMemberId === memberIds[name],
    );
    expect(arrangement).toBeDefined();
    await expect(recipientOption(page, name)).toContainText(
      yen(Number(arrangement!.amount.numerator)),
    );
  }
  await expect(paymentControls(panel, /\b(?:USD|EUR)\b/u)).toHaveCount(0);
});

const triggerKey = 'mobile-settlement:trigger';

async function openRecipientDialog(page: Page, ledger: MobileLedger) {
  await openOverview(page, ledger);
  const entry = bobYenEntry(page);
  await expect(entry).toBeVisible();
  await entry.tap();
  await expect(recipientDialog(page)).toBeVisible();

  return entry;
}

Given('已在 Bob 的日圓收款人面板', async ({ page, world }) => {
  world.set(triggerKey, await openRecipientDialog(page, world.get<MobileLedger>(ledgerKey)));
});

When('在收款人面板選 {string}', async ({ page, browserName }, recipient: 'Amy' | 'Dana') => {
  const panel = recipientDialog(page);
  const option = recipientOption(page, recipient);
  await expect(panel.locator(':focus')).toHaveCount(1);
  const tabStops = await panel.locator('button, a[href], [tabindex]').count();
  // macOS WebKit includes links in sequential navigation with Option+Tab.
  const tabKey = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  for (
    let index = 0;
    index < tabStops && !(await option.evaluate((element) => element.matches(':focus')));
    index++
  ) {
    await page.keyboard.press(tabKey);
  }
  await expect(option).toBeFocused();
  await page.keyboard.press('Enter');
});

When('以 Escape 關閉收款人面板', async ({ page }) => {
  await expect(recipientDialog(page).locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
});

Then('焦點回到 Bob 的日圓入口', async ({ page, world }) => {
  const ledger = world.get<MobileLedger>(ledgerKey);
  const entry = world.get<Locator>(triggerKey);
  await expect(recipientDialog(page)).toBeHidden();
  await expect(entry).toBeFocused();
  await expect(entry).toBeInViewport();
  expect(
    await entry.evaluate((element) => {
      const bounds = element.getBoundingClientRect();
      const yCoordinates = [bounds.top + 2, bounds.top + bounds.height / 2, bounds.bottom - 2];

      return yCoordinates.some((y) =>
        element.contains(document.elementFromPoint(bounds.left + bounds.width / 2, y)),
      );
    }),
  ).toBe(true);
  await expect
    .poll(() => entry.evaluate((element) => element.matches(':focus-visible')))
    .toBe(true);
  expect(await readMobileSettlement(world, ledger.apiPath, ledger.actor)).toEqual(ledger.before);
});

type Location = '總覽' | '收款人面板';
const positionKey = 'mobile-settlement:position';
const brokenImageKey = 'mobile-settlement:broken-image';

When('查看手機結算的 {string}', async ({ page, world, hasTouch }, position: Location) => {
  const ledger = world.get<MobileLedger>(ledgerKey);
  expect(['總覽', '收款人面板']).toContain(position);
  expect(hasTouch).toBe(true);
  if (!world.state.has(brokenImageKey)) {
    await mockAmyPhoto(page);
  }

  if (position === '總覽') await openOverview(page, ledger);
  else await openRecipientDialog(page, ledger);
  world.set(positionKey, position);
});

function avatarScope(page: Page, position: Location, name: 'Amy' | 'Dana') {
  return position === '總覽'
    ? page.getByRole('group', { name: `${name} JPY`, exact: true })
    : recipientOption(page, name);
}

async function expectDecorativeAvatar(avatar: Locator, row: Locator) {
  const boundary = await row.elementHandle();
  try {
    const tabStop = await avatar.evaluate((node, stopAt) => {
      for (
        let current: HTMLElement | SVGElement | null = node;
        current && current !== stopAt;
        current = current.parentElement
      ) {
        if (current.tabIndex >= 0 && !current.matches(':disabled')) return current.outerHTML;
      }

      return null;
    }, boundary);
    expect(tabStop).toBeNull();
  } finally {
    await boundary.dispose();
  }
}

Then('Amy 顯示帳號照片且 Dana 顯示姓名首字', async ({ page, world }) => {
  const position = world.get<Location>(positionKey);
  const amy = avatarScope(page, position, 'Amy');
  const dana = avatarScope(page, position, 'Dana');
  await expect(amy.getByText('Amy', { exact: true })).toBeVisible();
  await expect(dana.getByText('Dana', { exact: true })).toBeVisible();
  const image = amy.locator('img');
  await expect(image).toHaveAttribute('src', amyPhotoUrl);
  await expect
    .poll(() =>
      image.evaluate(
        (node) => node instanceof HTMLImageElement && node.complete && node.naturalWidth > 0,
      ),
    )
    .toBe(true);
  const initial = dana.getByText('D', { exact: true });
  await expect(initial).toBeVisible();
  await expect(dana.locator('img')).toHaveCount(0);
  await expectDecorativeAvatar(image, amy);
  await expectDecorativeAvatar(initial, dana);
});

Given('Amy 的帳號照片無法載入', async ({ page, world }) => {
  world.set(brokenImageKey, true);
  await page.route(amyPhotoUrl, (route) => route.abort('failed'));
});

Then('Amy 顯示姓名首字且仍可被選取', async ({ page, world }) => {
  const ledger = world.get<MobileLedger>(ledgerKey);
  const selected = bobYenArrangement(ledger, 'Amy');
  const option = recipientOption(page, 'Amy');
  await expect(option.getByText('A', { exact: true })).toBeVisible();
  await expect(option.getByText('Amy', { exact: true })).toBeVisible();
  await option.tap();
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === ledger.path + '/settlements/new' &&
      url.searchParams.get('arrangementKey') === selected.key,
  );
  await expect(
    paymentForm(page).getByRole('heading', { name: payerAndRecipient('Amy') }),
  ).toBeVisible();
});

function overviewBalances(page: Page) {
  return page.getByRole('region', { name: '成員淨額', exact: true });
}

function paymentControls(container: Locator, name?: RegExp) {
  return container.getByRole('button', { name }).or(container.getByRole('link', { name }));
}

Then('只有自己的付款列提供登記入口', async ({ page, world }) => {
  const { before, memberIds } = world.get<MobileLedger>(ledgerKey);
  const currencies = [
    ...new Set(
      before.settlement.arrangements
        .filter(({ debtorMemberId }) => debtorMemberId === memberIds.Bob)
        .map(({ currencyCode }) => currencyCode),
    ),
  ];
  const balances = overviewBalances(page);
  await expect(paymentControls(balances)).toHaveCount(currencies.length);
  for (const currency of currencies) {
    await expect(
      paymentControls(balances.getByRole('group', { name: `Bob ${currency}`, exact: true })),
    ).toHaveCount(1);
  }
  await expect(balances.getByRole('group', { name: 'Dana EUR', exact: true })).toBeVisible();
});

Then('顯示認領提示且沒有付款入口', async ({ page }) => {
  const summary = page.getByRole('region', { name: '應收應付摘要', exact: true });
  await expect(
    summary.getByText('連結同行者後，就能查看你的應收應付。', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: '認領同行者', exact: true })).toBeVisible();
  await expect(paymentControls(summary)).toHaveCount(0);
});

const draftKey = 'mobile-settlement:draft';
type PaymentDraft = {
  selected: ReturnType<typeof bobYenArrangement>;
  original: MobileLedger['before'];
};

function paidInput(page: Page) {
  return paymentForm(page).getByLabel('實付金額', { exact: true });
}

Given('Bob 付給 Amy 的表單已有實付草稿 {string}', async ({ page, world }, value: string) => {
  const ledger = world.get<MobileLedger>(ledgerKey);
  const selected = bobYenArrangement(ledger, 'Amy');
  const original = await readMobileSettlement(world, ledger.apiPath, ledger.actor);
  await page.goto(
    `${ledger.path}/settlements/new?arrangementKey=${encodeURIComponent(selected.key)}`,
  );
  const form = paymentForm(page);
  await expect(form.getByRole('heading', { name: payerAndRecipient('Amy') })).toBeVisible();
  await expect(form.getByText(yenDue(Number(selected.amount.numerator)))).toBeVisible();
  const input = paidInput(page);
  await expect(input).toHaveValue(selected.amount.numerator);
  await input.fill(value);
  world.set(draftKey, { selected, original } satisfies PaymentDraft);
});

When('把本次實付改成 {string}', async ({ page, world }, value: string) => {
  world.set(
    'mobile-settlement:preview-before-edit',
    await paymentForm(page).getByText('預計尚欠 Amy', { exact: true }).isVisible(),
  );
  const input = paidInput(page);
  const draft = value === '空白' ? '' : value;
  await input.fill(draft);
  await expect(input).toHaveValue(draft);
});

Then(
  '預覽本次實付 JPY {int} 且預計尚欠 Amy JPY {int}',
  async ({ page, world }, paid: number, remaining: number) => {
    const ledger = world.get<MobileLedger>(ledgerKey);
    const { selected, original } = world.get<PaymentDraft>(draftKey);
    expect(selected.amount).toEqual(exactAmount(String(paid + remaining)));
    const form = paymentForm(page);
    await expect(form.getByText('本次實付', { exact: true })).toBeVisible();
    await expect(form.getByText(yen(paid), { exact: true })).toBeVisible();
    await expect(form.getByText('預計尚欠 Amy', { exact: true })).toBeVisible();
    await expect(form.getByText(yen(remaining), { exact: true })).toBeVisible();
    await expect(paidInput(page)).toBeFocused();
    expect(await readMobileSettlement(world, ledger.apiPath, ledger.actor)).toEqual(original);
  },
);

Then('表單已清除先前的部分付款預覽', async ({ page, world }) => {
  const ledger = world.get<MobileLedger>(ledgerKey);
  const { original } = world.get<PaymentDraft>(draftKey);
  const form = paymentForm(page);
  await expect(form.getByText('本次實付', { exact: true })).toBeHidden();
  await expect(form.getByText('預計尚欠 Amy', { exact: true })).toBeHidden();
  await expect(paidInput(page)).toBeFocused();
  await form.getByRole('button', { name: '結清這筆安排', exact: true }).tap();
  await expect(paidInput(page)).toHaveAttribute('aria-invalid', 'true');
  expect(await readMobileSettlement(world, ledger.apiPath, ledger.actor)).toEqual(original);
  expect(world.get('mobile-settlement:preview-before-edit'), '原有效草稿應先顯示部分付款預覽').toBe(
    true,
  );
});

When('離開尚未送出的實付表單', async ({ page, world }) => {
  const ledger = world.get<MobileLedger>(ledgerKey);
  await paymentForm(page).getByRole('link', { name: '返回安排', exact: true }).first().tap();
  await expect(page).toHaveURL((url) => url.pathname === ledger.path + '/settlement');
  await expect(page.getByRole('heading', { name: '誰該付給誰', exact: true })).toBeVisible();
});

Then('該草稿的實付與欠款均未入帳變動', async ({ world }) => {
  const ledger = world.get<MobileLedger>(ledgerKey);
  const { original } = world.get<PaymentDraft>(draftKey);
  expect(await readMobileSettlement(world, ledger.apiPath, ledger.actor)).toEqual(original);
});

const submissionKey = 'mobile-settlement:submission';
type PartialSubmission = {
  command: SettleArrangementRequest;
  result: PartialArrangementPayment;
};

When('確認登記這筆部分付款', async ({ page, world }) => {
  const ledger = world.get<MobileLedger>(ledgerKey);
  const path = ledger.apiPath + '/settlements';
  const [response] = await Promise.all([
    page.waitForResponse(
      (reply) => reply.request().method() === 'POST' && new URL(reply.url()).pathname === path,
    ),
    paymentForm(page).getByRole('button', { name: '記錄部分還款', exact: true }).tap(),
  ]);
  expect(response.status()).toBe(201);
  const command = response.request().postDataJSON() as SettleArrangementRequest;
  const result = (await response.json()) as PartialArrangementPayment;
  expect(result.kind).toBe('partial');
  expect(result.repayment.id).toBe(command.repaymentId);
  world.set(submissionKey, { command, result } satisfies PartialSubmission);
});

Then('這次只登記付給 Amy 的五千日圓且其餘收款安排保留原額', async ({ page, world }) => {
  const ledger = world.get<MobileLedger>(ledgerKey);
  const { memberIds } = ledger;
  const { selected, original } = world.get<PaymentDraft>(draftKey);
  const { command, result } = world.get<PartialSubmission>(submissionKey);
  const status = paymentForm(page).getByRole('status').filter({ hasText: '已記錄部分還款' });
  await expect(status).toContainText('實付 JPY 5,000');
  await expect(status).toContainText('尚欠 JPY 3,000');
  expect(command).toMatchObject({
    arrangementKey: selected.key,
    accountingRevision: original.settlement.accountingRevision,
    debtorMemberId: memberIds.Bob,
    creditorMemberId: memberIds.Amy,
    currencyCode: 'JPY',
    expectedAmount: exactAmount('8000'),
    paidAmount: '5000',
  });
  expect(result.remainingAmount).toEqual(exactAmount('3000'));

  const after = await readMobileSettlement(world, ledger.apiPath, ledger.actor);
  const [newPayment] = after.repayments.filter(
    ({ id }) => !original.repayments.some((entry) => entry.id === id),
  );
  expect(after.repayments).toHaveLength(original.repayments.length + 1);
  expect(after.repayments).toEqual(expect.arrayContaining(original.repayments));
  expect(newPayment).toMatchObject({
    id: command.repaymentId,
    payerMemberId: memberIds.Bob,
    payeeMemberId: memberIds.Amy,
    amount: '5000',
    currencyCode: 'JPY',
    kind: 'independent',
    settlementId: null,
  });
  expect(after.settlement.accountingRevision).toBe(
    String(BigInt(original.settlement.accountingRevision) + 1n),
  );
  const terms = original.settlement.arrangements.map(({ key, ...arrangement }) => ({
    ...arrangement,
    amount: key === selected.key ? exactAmount('3000') : arrangement.amount,
  }));
  expect(after.settlement.arrangements.map(({ key: _key, ...arrangement }) => arrangement)).toEqual(
    expect.arrayContaining(terms),
  );
  expect(after.settlement.arrangements).toHaveLength(terms.length);
});
