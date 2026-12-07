import { expect } from '../../../support/fixtures.js';
import { namesIn } from '../../../support/expense-entry-011/form.js';
import {
  readExpenseEntrySources,
  readExpenseEntryTrip,
  type ExpenseEntryTrip,
} from '../../../support/expense-entry-011/trip.js';
import { callApi } from '../../../support/accounts-categories-trips.js';
import { expenseLink } from '../../../support/expense-helpers.js';
import { parseMoney } from '@split-ledger/shared';
import type { Request } from '@playwright/test';
import { Then } from '../../../support/fixtures.js';

Then(
  '旅行帳本新增一筆{string} {string} {string}，付款人為{string}，分攤者為{string}',
  async (
    { page, world },
    item: string,
    currency: string,
    amount: string,
    payer: string,
    listed: string,
  ) => {
    const fixture = world.get<ExpenseEntryTrip>('expense-entry:trip');
    const { trip, apiPath, actor, members } = fixture;
    const expectedShares = namesIn(listed)
      .map((name) => members.get(name))
      .sort();
    await expect(page).toHaveURL(new RegExp(`/trips/${trip.id}$`));
    await expect(expenseLink(page, item)).toHaveCount(1);

    const writes = world.get<Request[]>('expense-entry:writes');
    expect(writes).toHaveLength(1);
    const body = writes[0]!.postDataJSON();
    expect(body).toMatchObject({
      item,
      currencyCode: currency,
      amount,
      payerMemberId: members.get(payer),
    });
    expect(body.shareMemberIds.sort()).toEqual(expectedShares);
    expect(writes[0]!.headers()['x-operation-id']).toMatch(/^[0-9a-f-]{36}$/i);
    expect((await writes[0]!.response())?.status()).toBe(201);

    const detail = await callApi(world, 'GET', `${apiPath}/expenses/${body.id}`, undefined, actor);
    expect(detail.status()).toBe(200);
    const saved = await detail.json();
    expect(saved).toMatchObject({
      id: body.id,
      item,
      currencyCode: currency,
      payerMemberId: members.get(payer),
      creatorAccountId: world.get('expense-entry:actorId'),
    });
    expect(parseMoney(saved.amount, saved.minorUnit)).toBe(parseMoney(amount, saved.minorUnit));
    expect(saved.shares.map((share: { memberId: string }) => share.memberId).sort()).toEqual(
      expectedShares,
    );
    for (const share of saved.shares as {
      amount: { numerator: string; denominator: string; minorUnit: number };
    }[]) {
      expect(share.amount.minorUnit).toBe(saved.minorUnit);
      expect(BigInt(share.amount.numerator) * BigInt(expectedShares.length)).toBe(
        parseMoney(amount, saved.minorUnit) * BigInt(share.amount.denominator),
      );
    }

    const listing = await callApi(world, 'GET', `${apiPath}/expenses`, undefined, actor);
    expect(listing.status()).toBe(200);
    const before = world.get<Awaited<ReturnType<typeof readExpenseEntrySources>>>(
      'expense-entry:sourcesBefore',
    );
    const list = (await listing.json()) as { items: { id: string }[] };
    expect(list.items.map((row) => row.id).sort()).toEqual(
      [...before.expenses.map((row) => row.id), body.id].sort(),
    );
    const after = await readExpenseEntrySources(world, fixture);
    expect(after.expenses.filter((row) => row.id !== body.id)).toEqual(before.expenses);
    if (actor !== '小安' && !fixture.linkedMember) {
      const accessible = await readExpenseEntryTrip(world, fixture);
      expect(accessible.status()).toBe(200);
      expect(await accessible.json()).toMatchObject({
        access: { role: 'collaborator', linkedMemberId: null },
      });
    }
  },
);
