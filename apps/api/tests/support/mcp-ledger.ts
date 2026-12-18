import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import type { LedgerScope } from '../../src/modules/mcp/dependencies.js';
import type { LedgerWorld } from './world.js';
import { seedTrip, seedIdentity, type SeedTrip } from './seed.js';
import { seedShare, seedApprovedClaim } from './sharing/share-fixture.js';
import { seedGrant } from './mcp-grants.js';

interface LedgerTrip extends SeedTrip {
  members: Record<string, string>;
  shareId: string;
}

export function currentTrip(world: LedgerWorld) {
  return world.get<LedgerTrip>('mcp:trip');
}

export async function ledgerTrip(
  world: LedgerWorld,
  label: string,
  name: string,
  scopes: LedgerScope[],
  rows: Record<string, string>[],
) {
  const actor = await seedIdentity(world, label);
  // The owner is an active member too. Use the first unlinked active person.
  const owner = rows.find((row) => row.本人連結 === '否' && row.狀態 === '啟用')!.成員!;
  const trip = await seedTrip(world, name, owner);
  const { shareId } = await seedShare(world, trip, actor);
  const members: Record<string, string> = {};
  for (const row of rows) {
    const member = row.成員!;
    if (member !== owner) {
      await world.db.query(
        "INSERT INTO trip_members(id,owner_id,trip_id,role,name,is_active) VALUES($1,$2,$3,'companion',$4,$5)",
        [randomUUID(), trip.owner_id, trip.id, member, row.狀態 === '啟用'],
      );
    }
    const result = await world.db.query(
      'SELECT id,is_active FROM trip_members WHERE trip_id=$1 AND name=$2',
      [trip.id, member],
    );
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].is_active).toBe(row.狀態 === '啟用');
    members[member] = result.rows[0].id;
    if (row.本人連結 === '是') await seedApprovedClaim(world, trip, shareId, result.rows[0].id);
  }
  world.set('mcp:trip', { ...trip, shareId, members });
  await seedGrant(world, label, scopes);
  await rememberLedger(world);
}

export async function snapshot(world: LedgerWorld) {
  const { id } = currentTrip(world);
  const result = await world.db.query(
    `SELECT accounting_revision,
   (SELECT jsonb_agg(e ORDER BY id) FROM expenses e WHERE trip_id=$1) AS expenses,
   (SELECT jsonb_agg(s ORDER BY expense_id,member_id) FROM expense_shares s WHERE trip_id=$1) AS shares,
   (SELECT jsonb_agg(r ORDER BY operation_id) FROM shared_operation_receipts r WHERE trip_id=$1) AS receipts,
   (SELECT jsonb_agg(m ORDER BY id) FROM trip_members m WHERE trip_id=$1) AS members,
   (SELECT jsonb_agg(p ORDER BY id) FROM repayments p WHERE trip_id=$1) AS repayments,
   (SELECT jsonb_agg(a ORDER BY id) FROM settlements a WHERE trip_id=$1) AS settlements
   FROM trips WHERE id=$1`,
    [id],
  );
  expect(result.rows).toHaveLength(1);

  return result.rows[0];
}

export async function rememberLedger(world: LedgerWorld) {
  world.set('mcp:before', await snapshot(world));
}

export async function unchanged(world: LedgerWorld) {
  expect(await snapshot(world)).toEqual(world.get('mcp:before'));
}
