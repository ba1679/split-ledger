import { randomUUID } from 'node:crypto';
import { callApi, seedIdentity, seedTrip } from '../../../../api/tests/support/seed.js';
import {
  seedApprovedClaim,
  seedShare,
} from '../../../../api/tests/support/sharing/share-fixture.js';
import { snapshotSplittingSources } from '../../../../api/tests/support/splitting/expense-fixture.js';
import type { LedgerWorld } from '../../../../api/tests/support/world.js';

const owner = '小安';
const collaborator = '乙';
const tripName = '日本旅行';

export const expenseEntryRoles = {
  擁有者: { actor: owner, linkedMember: null },
  已認領共享成員: { actor: collaborator, linkedMember: '小美' },
  未認領共享成員: { actor: collaborator, linkedMember: null },
  已連結成員停用: { actor: collaborator, linkedMember: '小林' },
} as const;

export type ExpenseEntryRole = keyof typeof expenseEntryRoles;

export async function seedExpenseEntryTrip(world: LedgerWorld, role: ExpenseEntryRole) {
  const trip = await seedTrip(world, tripName, owner, {
    startDate: '2027-03-11',
    endDate: '2027-03-12',
  });
  const {
    rows: [ownerMember],
  } = await world.db.query<{ id: string }>(
    "SELECT id FROM trip_members WHERE trip_id=$1 AND role='owner'",
    [trip.id],
  );
  if (!ownerMember) throw new Error('Expense entry fixture requires an owner member');

  const members = new Map([['小安', ownerMember.id]]);
  for (const name of ['小美', '小宇', '小林']) {
    const id = randomUUID();

    await world.db.query(
      "INSERT INTO trip_members(id,owner_id,trip_id,role,name,is_active) VALUES($1,$2,$3,'companion',$4,true)",
      [id, trip.owner_id, trip.id, name],
    );
    members.set(name, id);
  }

  const { actor, linkedMember } = expenseEntryRoles[role];
  if (actor === collaborator) {
    const identity = await seedIdentity(world, collaborator);
    const { shareId } = await seedShare(world, trip, identity);

    if (linkedMember) await seedApprovedClaim(world, trip, shareId, members.get(linkedMember)!);
  }

  await world.db.query('UPDATE trip_members SET is_active=false WHERE id=$1', [
    members.get('小林'),
  ]);

  return { actor, apiPath: `/api/trips/${trip.id}`, members, trip, linkedMember };
}

export type ExpenseEntryTrip = Awaited<ReturnType<typeof seedExpenseEntryTrip>>;

export function readExpenseEntryTrip(world: LedgerWorld, { actor, apiPath }: ExpenseEntryTrip) {
  return callApi(world, 'GET', apiPath, undefined, actor);
}

export function readExpenseEntrySources(world: LedgerWorld, { trip }: ExpenseEntryTrip) {
  return snapshotSplittingSources(world, trip.id);
}
