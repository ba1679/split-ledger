import { expect, type Page } from '@playwright/test';

export const useExpenseSheet = (page: Page) => (page.viewportSize()?.width ?? Infinity) <= 700;

export const expenseMemberTrigger = (page: Page, kind: '付款人' | '分攤者') =>
  page.getByRole('button', { name: new RegExp(`^${kind}(?:$|[：: ])`) });

function choiceName(name: string) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  return new RegExp(`^${escaped}(?:\\s*[（(]我[）)])?$`);
}

export async function chooseExpensePayer(page: Page, name: string, touch = false) {
  if (!useExpenseSheet(page)) {
    const radio = page.getByRole('radio', { name, exact: true });
    await radio.check();
    await expect(radio).toBeChecked();

    return;
  }

  const trigger = expenseMemberTrigger(page, '付款人');
  if (touch) await trigger.tap();
  else await trigger.click();
  const panel = page.getByRole('dialog', { name: '選擇付款人', exact: true });
  const radio = panel.getByRole('radio', { name: choiceName(name) });
  if (touch) await radio.tap();
  else await radio.check();
  await expect(radio).toBeChecked();
  const done = panel.getByRole('button', { name: '完成', exact: true });
  if (touch) await done.tap();
  else await done.click();
  await expect(trigger).toContainText(name);
}

export async function chooseExpenseShares(
  page: Page,
  names: readonly string[],
  available: readonly string[],
  touch = false,
) {
  const mobile = useExpenseSheet(page);
  const trigger = expenseMemberTrigger(page, '分攤者');
  const panel = page.getByRole('dialog', { name: '選擇分攤者', exact: true });
  if (mobile) {
    if (touch) await trigger.tap();
    else await trigger.click();
  }
  const scope = mobile ? panel : page;
  for (const name of available) {
    const control = scope.getByRole('checkbox', { name: choiceName(name) });
    const checked = names.includes(name);
    if (touch) {
      if ((await control.isChecked()) !== checked) await control.tap();
    } else await control.setChecked(checked);

    await expect(control).toBeChecked({ checked });
  }

  if (mobile) {
    const done = panel.getByRole('button', { name: '完成', exact: true });
    if (touch) await done.tap();
    else await done.click();
    await expect(panel).not.toBeVisible();
  }
}

export async function selectPayerOnly(page: Page) {
  await page.getByRole('button', { name: '僅付款人', exact: true }).click();
}
