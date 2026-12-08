import { expect } from '../../../support/fixtures.js';
import {
  readExpenseEntrySources,
  type ExpenseEntryTrip,
} from '../../../support/expense-entry-011/trip.js';
import { callApi } from '../../../support/accounts-categories-trips.js';
import type { Request } from '@playwright/test';
import { Then } from '../../../support/fixtures.js';

Then('帳本未新增這筆支出', async ({ world }) => {
  const fixture = world.get<ExpenseEntryTrip>('expense-entry:trip');
  const response = await callApi(
    world,
    'GET',
    `${fixture.apiPath}/expenses`,
    undefined,
    fixture.actor,
  );
  expect(response.status()).toBe(200);
  const before = world.get<Awaited<ReturnType<typeof readExpenseEntrySources>>>(
    'expense-entry:sourcesBefore',
  );
  const listing = (await response.json()) as { items: { id: string }[] };
  expect(listing.items.map((row) => row.id).sort()).toEqual(
    before.expenses.map((row) => row.id).sort(),
  );
  expect(await readExpenseEntrySources(world, fixture)).toEqual(before);
  expect(world.get<Request[]>('expense-entry:writes')).toHaveLength(0);
});
