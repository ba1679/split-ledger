import { expect } from '@playwright/test';
import { seedIdentity, seedTrip } from './seed.js';
import { seedShare } from './sharing/share-fixture.js';
import type { LedgerWorld } from './world.js';

export async function seedAuthorizedTrips(
  world: LedgerWorld,
  label: string,
  rows: Record<string, string>[],
) {
  const actor = await seedIdentity(world, label);
  const trips = new Map<string, string>();
  for (const row of rows) {
    const alias = row.旅行!;
    const trip = await seedTrip(world, alias, '旅行擁有者', {
      startDate: row.起日!,
      endDate: row.迄日!,
    });
    const name = alias.startsWith('東京') ? '東京旅行' : alias;
    await world.db.query(
      'UPDATE trips SET name=$1, deleted_at=CASE WHEN $2 THEN now() END WHERE id=$3',
      [name, row.狀態 === '垃圾桶', trip.id],
    );
    if (row.權限 === '可讀') await seedShare(world, trip, actor);
    trips.set(alias, trip.id);
    const result = await world.db.query(
      `SELECT t.name, t.start_date::text, t.end_date::text, t.deleted_at IS NULL AS active,
              s.id IS NOT NULL AS shared
       FROM trips t LEFT JOIN trip_shares s
         ON s.trip_id=t.id AND s.account_id=$2 AND s.ended_at IS NULL
       WHERE t.id=$1`,
      [trip.id, actor.id],
    );
    expect(result.rows).toEqual([
      {
        name,
        start_date: row.起日,
        end_date: row.迄日,
        active: row.狀態 === '使用中',
        shared: row.權限 === '可讀',
      },
    ]);
  }
  world.set('mcp:trips', trips);
  world.set('mcp:before', await tripSnapshot(world));
}

export async function tripSnapshot(world: LedgerWorld) {
  const ids = [...world.get<Map<string, string>>('mcp:trips').values()];
  const result = await world.db.query(
    `SELECT to_jsonb(t) AS trip,
            (SELECT count(*) FROM expenses e WHERE e.trip_id=t.id) AS expenses
     FROM trips t WHERE t.id=ANY($1::uuid[]) ORDER BY t.id`,
    [ids],
  );

  return result.rows;
}
