import { test, expect } from '../fixtures.js';
import { login } from '../browser.js';
import { prepareTrip } from './shared-ledger-fixture.js';
import { seedTrip } from '../../../../api/tests/support/seed.js';
import { seedPendingInvitation } from '../../../../api/tests/support/sharing/share-fixture.js';

function link(token: string) {
  return '/invite#' + new URLSearchParams({ token });
}

test('a second invitation replaces the preview during same-document fragment navigation', async ({
  page,
  world,
}) => {
  const { trip, collaborator } = await prepareTrip(page, world);
  const oldInvite = await seedPendingInvitation(world, trip, collaborator);
  await world.db.query('UPDATE trip_invitations SET revoked_at=now() WHERE id=$1', [oldInvite.id]);
  const next = await seedTrip(world, '台南旅行');
  const newInvite = await seedPendingInvitation(world, next, collaborator);
  await login(page, world, '乙');
  await page.goto(link(oldInvite.token));
  await expect(page.getByRole('alert')).toContainText('這份邀請目前無法使用。');

  await page.evaluate((location) => {
    window.location.hash = new URL(location, window.location.origin).hash;
  }, link(newInvite.token));
  await expect(page.getByRole('heading', { name: next.name, exact: true })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('');
  await page.getByRole('button', { name: '接受邀請', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/trips/${next.id}$`));
});

test('a committed invitation retries only the authoritative trip read after navigation fails', async ({
  page,
  world,
}) => {
  const { trip, collaborator, apiPath, path } = await prepareTrip(page, world);
  const invitation = await seedPendingInvitation(world, trip, collaborator);
  await login(page, world, '乙');
  let writes = 0;
  let disconnect = true;
  page.on('request', (request) => {
    if (
      request.method() === 'POST' &&
      new URL(request.url()).pathname === '/api/invitations/accept'
    )
      writes++;
  });
  await page.route(`**${apiPath}`, async (route) => {
    if (disconnect) await route.abort('failed');
    else await route.continue();
  });
  await page.goto(link(invitation.token));
  await page.getByRole('button', { name: '接受邀請', exact: true }).click();
  const retry = page.getByRole('button', { name: '重試讀取', exact: true });
  await expect(retry).toBeVisible();
  await expect(page.getByRole('button', { name: '接受邀請', exact: true })).toBeDisabled();
  disconnect = false;
  await retry.click();
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  expect(writes).toBe(1);
  expect(
    (await world.db.query('SELECT id FROM trip_shares WHERE invitation_id=$1', [invitation.id]))
      .rows,
  ).toHaveLength(1);
});

test('an old accepted invitation cannot redirect a newer invitation in the same tab', async ({
  page,
  world,
}) => {
  const { trip, collaborator, apiPath } = await prepareTrip(page, world);
  const prior = await seedPendingInvitation(world, trip, collaborator);
  const next = await seedTrip(world, '台南旅行');
  const newInvite = await seedPendingInvitation(world, next, collaborator);
  await login(page, world, '乙');
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let ready = () => {};
  const oldRead = new Promise<void>((resolve) => {
    ready = resolve;
  });
  await page.route(`**${apiPath}`, async (route) => {
    const response = await route.fetch();
    expect(response.status()).toBe(200);
    ready();
    await gate;
    await route.fulfill({ response });
  });
  try {
    await page.goto(link(prior.token));
    await page.getByRole('button', { name: '接受邀請', exact: true }).click();
    await oldRead;
    await page.evaluate((location) => {
      window.location.hash = new URL(location, window.location.origin).hash;
    }, link(newInvite.token));
    await expect(page.getByRole('heading', { name: next.name, exact: true })).toBeVisible();
    const finished = page.waitForResponse(
      (response) => new URL(response.url()).pathname === apiPath,
    );
    release();
    await finished;
    await page.getByRole('button', { name: '接受邀請', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/trips/${next.id}$`));
  } finally {
    release();
  }
});
