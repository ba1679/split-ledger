import { test, expect, request } from '@playwright/test';
import { copyFile, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { migrate, migrationsDirectory } from '../../../src/db/migrate.js';
import { createWorkerDatabase } from '../database.js';
import { LedgerWorld } from '../world.js';
import { seedTrip, seedExpense, seedIdentity } from '../seed.js';
import { managementSnapshot, seedLifecycleSources, sharedSnapshot } from './baseline.js';
import { seedPendingInvitation, seedShare, seedUnlinkedClaim } from '../sharing/share-fixture.js';

function withGoogleCompanionColumns(members: readonly Record<string, unknown>[]) {
  return members.map((member) => ({ ...member, auto_created: false, google_email_hint: null }));
}

test('official upgrade backfills existing trip reservations without altering accounting and is repeatable', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ledger-official-archive-'));
  let database: Awaited<ReturnType<typeof createWorkerDatabase>> | undefined;
  const api = await request.newContext();
  try {
    const archive = pathToFileURL(`${directory}/`);
    for (const name of [
      '0001_currencies.sql',
      '0002_accounts_and_ownership.sql',
      '0003_trip_splitting.sql',
    ])
      await copyFile(new URL(name, migrationsDirectory), new URL(name, archive));
    database = await createWorkerDatabase(test.info().workerIndex + 10000, (pool) =>
      migrate(pool, archive),
    );
    const world = new LedgerWorld(database.pool, api, 'http://127.0.0.1', randomUUID());
    const trip = await seedTrip(world, '升級前既有旅行', 'Alice', {
      startDate: '2027-03-10',
      endDate: '2027-03-15',
    });
    await seedExpense(world, {
      owner: 'Alice',
      tripName: '升級前既有旅行',
      item: '原有支出',
      amount: '100',
      currencyCode: 'JPY',
      categoryName: '餐飲',
    });
    const beforeTrip = (await database.pool.query('SELECT * FROM trips WHERE id=$1', [trip.id]))
      .rows[0]!;
    const tables = ['trip_members', 'expenses', 'expense_shares', 'categories'];
    const before = new Map<string, Record<string, unknown>[]>();
    for (const table of tables)
      before.set(
        table,
        (await database.pool.query(`SELECT * FROM ${table} ORDER BY to_jsonb(${table})::text`))
          .rows,
      );
    await migrate(database.pool);
    const after = (await database.pool.query('SELECT * FROM trips WHERE id=$1', [trip.id]))
      .rows[0]!;
    expect(
      Object.fromEntries(
        Object.entries(after).filter(
          ([key]) => !['deleted_at', 'lifecycle_revision', 'thumbnail_revision'].includes(key),
        ),
      ),
    ).toEqual(beforeTrip);
    expect(after).toMatchObject({
      deleted_at: null,
      lifecycle_revision: '0',
      thumbnail_revision: '0',
    });
    const reservation = (
      await database.pool.query('SELECT * FROM trip_id_reservations WHERE trip_id=$1', [trip.id])
    ).rows;
    expect(reservation).toEqual([
      {
        trip_id: trip.id,
        owner_id: beforeTrip.owner_id,
        reserved_at: beforeTrip.created_at,
        purged_at: null,
      },
    ]);
    for (const table of tables) {
      const original = before.get(table)!;
      const expected =
        table === 'expenses'
          ? original.map((expense) => ({
              ...expense,
              creator_account_id: expense.owner_id,
              revision: '0',
            }))
          : table === 'trip_members'
            ? withGoogleCompanionColumns(original)
            : original;
      expect(
        (await database.pool.query(`SELECT * FROM ${table} ORDER BY to_jsonb(${table})::text`))
          .rows,
      ).toEqual(expected);
    }
    const migrations = (await database.pool.query('SELECT * FROM _ledger_migrations ORDER BY name'))
      .rows;
    expect(migrations.map((row) => row.name)).toEqual(
      (await readdir(migrationsDirectory)).filter((name) => name.endsWith('.sql')).sort(),
    );
    await migrate(database.pool);
    expect(
      (await database.pool.query('SELECT * FROM _ledger_migrations ORDER BY name')).rows,
    ).toEqual(migrations);
    expect(
      (await database.pool.query('SELECT * FROM trip_id_reservations WHERE trip_id=$1', [trip.id]))
        .rows,
    ).toEqual(reservation);
    await expect(
      database.pool.query('DELETE FROM trip_id_reservations WHERE trip_id=$1', [trip.id]),
    ).rejects.toMatchObject({ code: '23514' });
    await expect(
      database.pool.query('UPDATE trip_id_reservations SET purged_at=now() WHERE trip_id=$1', [
        trip.id,
      ]),
    ).rejects.toMatchObject({ code: '23514' });
    expect(
      (await database.pool.query('SELECT * FROM trip_id_reservations WHERE trip_id=$1', [trip.id]))
        .rows,
    ).toEqual(reservation);
  } finally {
    try {
      await database?.dispose();
    } finally {
      await api.dispose();
      await rm(directory, { recursive: true, force: true });
    }
  }
});

test('sharing migration preserves a full legacy ledger and enforces sharing constraints', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ledger-before-sharing-'));
  const archive = pathToFileURL(`${directory}/`);
  let database: Awaited<ReturnType<typeof createWorkerDatabase>> | undefined;
  const api = await request.newContext();
  try {
    for (const name of [
      '0001_currencies.sql',
      '0002_accounts_and_ownership.sql',
      '0003_trip_splitting.sql',
      '0004_trip_management.sql',
      '0005_trip_purge.sql',
    ]) {
      await copyFile(new URL(name, migrationsDirectory), new URL(name, archive));
    }
    database = await createWorkerDatabase(test.info().workerIndex + 20000, (pool) =>
      migrate(pool, archive),
    );
    const { pool } = database;
    const world = new LedgerWorld(pool, api, 'http://127.0.0.1', randomUUID());
    const { trip, members } = await seedLifecycleSources(world);
    const before = await managementSnapshot(world);
    const neighbors = await sharedSnapshot(world);
    expect(new Set(before.expenses.map(({ currency_code }) => currency_code))).toEqual(
      new Set(['JPY', 'TWD']),
    );
    expect(before).toMatchObject({
      repayments: [expect.any(Object), expect.any(Object)],
      settlements: [expect.any(Object)],
      adjustments: [expect.any(Object), expect.any(Object)],
      thumbnails: [expect.any(Object)],
    });

    await migrate(pool);
    const withSharingColumns = ({
      expenses,
      members: legacyMembers,
      ...snapshot
    }: Awaited<ReturnType<typeof managementSnapshot>>) => ({
      ...snapshot,
      members: withGoogleCompanionColumns(legacyMembers),
      expenses: expenses.map((expense) => ({
        ...expense,
        creator_account_id: expense.owner_id,
        revision: '0',
      })),
    });
    const after = await managementSnapshot(world);
    expect(after).toEqual(withSharingColumns(before));
    const snapshotPath = test.info().outputPath('legacy-ledger-snapshots.json');
    await writeFile(snapshotPath, JSON.stringify({ before, after }, null, 2));
    await test
      .info()
      .attach('legacy-ledger-snapshots', { path: snapshotPath, contentType: 'application/json' });
    expect(await sharedSnapshot(world)).toEqual({
      other: withSharingColumns(neighbors.other),
      outsider: withSharingColumns(neighbors.outsider),
      users: neighbors.users,
      currencies: neighbors.currencies,
    });
    const migrations = await pool.query('SELECT * FROM _ledger_migrations ORDER BY name');
    await migrate(pool);
    expect((await pool.query('SELECT * FROM _ledger_migrations ORDER BY name')).rows).toEqual(
      migrations.rows,
    );
    expect(await managementSnapshot(world)).toEqual(withSharingColumns(before));

    const expenseId = before.expenses[0]!.id;
    await expect(
      pool.query('UPDATE expenses SET revision=-1 WHERE id=$1', [expenseId]),
    ).rejects.toMatchObject({ code: '23514', constraint: 'expenses_revision_nonnegative' });
    await expect(
      pool.query('UPDATE expenses SET creator_account_id=$1 WHERE id=$2', [
        randomUUID(),
        expenseId,
      ]),
    ).rejects.toMatchObject({ code: '23503', constraint: 'expenses_creator_account_fk' });

    const member = await seedIdentity(world, 'Guest');
    await seedPendingInvitation(world, trip, member);
    await expect(seedPendingInvitation(world, trip, member)).rejects.toMatchObject({
      code: '23505',
      constraint: 'trip_invitations_pending_email_uq',
    });
    const { shareId } = await seedShare(world, trip, member);
    await expect(seedShare(world, trip, member)).rejects.toMatchObject({
      code: '23505',
      constraint: 'trip_shares_active_account_uq',
    });
    await seedUnlinkedClaim(world, trip, shareId, members.Amy, 'pending');
    await expect(
      seedUnlinkedClaim(world, trip, shareId, members.Bob, 'pending'),
    ).rejects.toMatchObject({
      code: '23505',
      constraint: 'trip_member_claims_pending_share_uq',
    });
    const otherTrip = world.tripManagement.ids.trips.get('台南旅行');
    const otherMember = (
      await pool.query("SELECT id FROM trip_members WHERE trip_id=$1 AND role='owner'", [otherTrip])
    ).rows[0]!;
    await expect(
      pool.query('UPDATE trip_shares SET linked_member_id=$1 WHERE id=$2', [
        otherMember.id,
        shareId,
      ]),
    ).rejects.toMatchObject({ code: '23503', constraint: 'trip_shares_linked_member_fk' });

    await pool.query('UPDATE trip_shares SET linked_member_id=$1 WHERE id=$2', [
      members.Amy,
      shareId,
    ]);
    const guest = await seedIdentity(world, 'Second guest');
    const secondShare = await seedShare(world, trip, guest);
    await expect(
      pool.query('UPDATE trip_shares SET linked_member_id=$1 WHERE id=$2', [
        members.Amy,
        secondShare.shareId,
      ]),
    ).rejects.toMatchObject({ code: '23505', constraint: 'trip_shares_active_member_uq' });

    const operationId = randomUUID();
    await pool.query(
      `INSERT INTO shared_operation_receipts(actor_account_id,operation_id,trip_id,kind,request_fingerprint)
       VALUES ($1,$2,$3,'accept_invitation',$4)`,
      [member.id, operationId, trip.id, Buffer.alloc(32, 1)],
    );
    await expect(
      pool.query('DELETE FROM shared_operation_receipts WHERE operation_id=$1', [operationId]),
    ).rejects.toMatchObject({ code: '23514' });
    await pool.query('UPDATE trips SET deleted_at=now() WHERE id=$1', [trip.id]);
    await pool.query('SELECT app_purge_trip($1,$2)', [trip.owner_id, trip.id]);
    for (const table of ['trip_invitations', 'trip_shares', 'trip_member_claims']) {
      expect(
        (await pool.query(`SELECT id FROM ${table} WHERE trip_id=$1`, [trip.id])).rows,
      ).toEqual([]);
    }
    expect((await managementSnapshot(world)).trips).toEqual([]);
    expect(
      (
        await pool.query('SELECT operation_id FROM shared_operation_receipts WHERE trip_id=$1', [
          trip.id,
        ])
      ).rows,
    ).toEqual([{ operation_id: operationId }]);
  } finally {
    try {
      await database?.dispose();
    } finally {
      await api.dispose();
      await rm(directory, { recursive: true, force: true });
    }
  }
});
