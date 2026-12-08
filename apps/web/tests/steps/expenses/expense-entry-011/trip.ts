import { Given, expect } from '../../../support/fixtures.js';
import { login } from '../../../support/browser.js';
import { callApi } from '../../../support/accounts-categories-trips.js';
import {
  expenseEntryRoles,
  readExpenseEntrySources,
  readExpenseEntryTrip,
  seedExpenseEntryTrip,
  type ExpenseEntryRole,
} from '../../../support/expense-entry-011/trip.js';
import type { Request } from '@playwright/test';

Given('旅行有可記帳的{string}', async ({ page, world }, role: ExpenseEntryRole) => {
  expect(Object.hasOwn(expenseEntryRoles, role)).toBe(true);
  const fixture = await seedExpenseEntryTrip(world, role);
  const { trip, members, actor, linkedMember, apiPath } = fixture;
  const identity = await login(page, world, actor);
  const response = await readExpenseEntryTrip(world, fixture);
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({
    id: trip.id,
    access: {
      role: role === '擁有者' ? 'owner' : 'collaborator',
      linkedMemberId:
        role === '擁有者' ? members.get('小安') : linkedMember ? members.get(linkedMember) : null,
    },
  });

  const memberResponse = await callApi(world, 'GET', `${apiPath}/members`, undefined, actor);
  expect(memberResponse.status()).toBe(200);
  expect(await memberResponse.json()).toMatchObject({
    items: expect.arrayContaining(
      [...members].map(([name, id]) =>
        expect.objectContaining({ id, name, isActive: name !== '小林' }),
      ),
    ),
  });
  world.set('expense-entry:trip', fixture);
  world.set('expense-entry:actorId', identity.id);
  world.set('browser:expenseFormTrip', trip);
  world.set('expense-entry:sourcesBefore', await readExpenseEntrySources(world, fixture));

  const writes: Request[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === `${apiPath}/expenses`)
      writes.push(request);
  });
  world.set('expense-entry:writes', writes);
});
