import { randomUUID } from 'node:crypto';
import {
  callApi,
  seedExpense,
  seedIdentity,
  seedTrip,
} from '../../../../api/tests/support/seed.js';
import {
  seedApprovedClaim,
  seedPendingInvitation,
  seedShare,
} from '../../../../api/tests/support/sharing/share-fixture.js';
import { login } from '../browser.js';
import { test, expect } from '../fixtures.js';

test('only the invited email can join, with the Google name added when no companion is available', async ({
  page,
  world,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const trip = await seedTrip(world, '同名共享旅行', '甲');
  const invited = await seedIdentity(world, '乙');
  const occupied = await seedIdentity(world, '丙');
  const existing = randomUUID();
  expect(
    (
      await callApi(world, 'POST', `/api/trips/${trip.id}/members`, {
        id: existing,
        name: '原同行者',
      })
    ).status(),
  ).toBe(201);
  const { shareId } = await seedShare(world, trip, occupied);
  await seedApprovedClaim(world, trip, shareId, existing);
  await world.db.query('UPDATE auth."user" SET name=$1 WHERE id=$2', ['甲', invited.id]);
  const invitation = await seedPendingInvitation(world, trip, invited);
  const path = `/trips/${trip.id}`;

  await login(page, world, '丁');
  await page.goto('/invite#' + new URLSearchParams({ token: invitation.token }));
  await expect(page.getByRole('button', { name: '切換 Google 帳號' })).toBeVisible();
  const denied = await callApi(
    world,
    'POST',
    '/api/invitations/accept',
    {
      token: invitation.token,
      operationId: randomUUID(),
    },
    '丁',
  );
  expect(denied.status()).toBe(404);

  await page.goto('/');
  await login(page, world, '乙');
  await page.goto('/invite#' + new URLSearchParams({ token: invitation.token }));
  await page.getByRole('button', { name: '接受邀請', exact: true }).click();
  await expect(page).toHaveURL(path);
  await expect(page.getByRole('region', { name: '設定分帳身分' })).toHaveCount(0);
  const current = await callApi(world, 'GET', `/api${path}`, undefined, '乙');
  const linkedId = (await current.json()).access.linkedMemberId;
  const members = await callApi(world, 'GET', `/api${path}/members`, undefined, '乙');
  const names = (await members.json()).items.filter(
    (member: { name: string }) => member.name === '甲',
  );
  expect(names).toHaveLength(2);
  expect(new Set(names.map((member: { displayName: string }) => member.displayName)).size).toBe(2);
  for (const member of names) {
    expect(member.displayName).toMatch(/^甲 \(.+…/);
    expect(member.displayName).not.toContain(invited.email);
  }
  const ownName = names.find((member: { id: string }) => member.id === linkedId).displayName;
  await page.goto(path + '/expenses/new');
  await expect(page.getByRole('checkbox', { name: ownName, exact: true })).toBeVisible();
});

test('selecting an existing companion links immediately and renames the original expense participant', async ({
  page,
  world,
}) => {
  const trip = await seedTrip(world, '有同行者的旅行', '甲');
  const memberId = randomUUID();
  const added = await callApi(world, 'POST', `/api/trips/${trip.id}/members`, {
    id: memberId,
    name: '原同行者',
  });
  expect(added.status()).toBe(201);
  const path = `/trips/${trip.id}`;
  const expense = await seedExpense(world, {
    owner: '甲',
    tripName: '有同行者的旅行',
    item: '原帳務',
    amount: '120',
    currencyCode: 'JPY',
  });
  await world.db.query('UPDATE expenses SET payer_member_id=$1 WHERE id=$2', [
    memberId,
    expense.id,
  ]);
  const invitation = await seedPendingInvitation(world, trip, await seedIdentity(world, '乙'));
  await login(page, world, '乙');
  await page.goto('/invite#' + new URLSearchParams({ token: invitation.token }));
  await page.getByRole('button', { name: '接受邀請', exact: true }).click();
  const onboarding = page.getByRole('region', { name: '設定分帳身分', exact: true });
  await onboarding.getByRole('radio', { name: '原同行者', exact: true }).check();
  await onboarding.getByRole('button', { name: '確認連結', exact: true }).click();
  await expect(onboarding).toHaveCount(0);

  const current = await callApi(world, 'GET', `/api${path}`, undefined, '乙');
  expect((await current.json()).access.linkedMemberId).toBe(memberId);
  const saved = await callApi(world, 'GET', `/api${path}/expenses/${expense.id}`, undefined, '乙');
  expect(await saved.json()).toMatchObject({ payerMemberId: memberId, amount: '120' });
  await page.goto(path + '/expenses/' + expense.id);
  await expect(page.getByText('乙 付款', { exact: true })).toBeVisible();
});

test('accepting a fresh invite opens the same personal ledger without another companion choice', async ({
  page,
  world,
}) => {
  const trip = await seedTrip(world, '重新加入的旅行');
  const guest = await seedIdentity(world, '乙');
  const path = `/trips/${trip.id}`;
  const base = `/api${path}`;
  const first = await seedPendingInvitation(world, trip, guest);
  await login(page, world, '乙');
  await page.goto('/invite#' + new URLSearchParams({ token: first.token }));
  await page.getByRole('button', { name: '接受邀請', exact: true }).click();
  await expect(page).toHaveURL(path);
  const original = await callApi(world, 'GET', base, undefined, '乙');
  const { ownerMemberId, access } = await original.json();
  expect(access.linkedMemberId).toEqual(expect.any(String));

  const expense = await world.api.post(`${base}/expenses`, {
    headers: {
      origin: world.get<string>('webOrigin'),
      cookie: world.users.get('甲')!.cookie,
      'X-Operation-Id': randomUUID(),
    },
    data: {
      id: randomUUID(),
      item: '原本的車票',
      amount: '800',
      currencyCode: 'JPY',
      spentOn: '2027-03-11',
      payerMemberId: ownerMemberId,
      shareMemberIds: [ownerMemberId, access.linkedMemberId],
    },
  });
  expect(expense.status()).toBe(201);
  expect(
    (await callApi(world, 'POST', `${base}/leave`, { operationId: randomUUID() }, '乙')).status(),
  ).toBe(204);

  const next = await seedPendingInvitation(world, trip, guest);
  await page.goto('/invite#' + new URLSearchParams({ token: next.token }));
  await page.getByRole('button', { name: '接受邀請', exact: true }).click();
  await expect(page).toHaveURL(path);
  await expect(page.getByRole('region', { name: '個人花費摘要' })).toContainText('400');
  await expect(page.getByRole('region', { name: '設定分帳身分' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /原本的車票/ })).toBeVisible();
  const current = await callApi(world, 'GET', base, undefined, '乙');
  expect(await current.json()).toMatchObject({ access: { linkedMemberId: access.linkedMemberId } });
});
