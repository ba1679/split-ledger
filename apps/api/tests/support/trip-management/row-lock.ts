import { expect } from '@playwright/test';
import type { LedgerWorld } from '../world.js';

export async function holdTripRow(world: LedgerWorld, tripId: string) {
  const client = await world.db.connect();
  let released = false;
  const release = async () => {
    if (released) return;
    released = true;
    try {
      await client.query('ROLLBACK');
    } finally {
      client.release();
      world.tripManagement.cleanups.delete(release);
    }
  };

  world.tripManagement.cleanups.add(release);
  try {
    await client.query('BEGIN');
    const locked = await client.query('SELECT id FROM trips WHERE id=$1 FOR UPDATE', [tripId]);

    expect(locked.rows).toHaveLength(1);
    const pid = (await client.query<{ pid: number }>('SELECT pg_backend_pid() AS pid')).rows[0]!
      .pid;

    return {
      release,
      async waitForBlockedWriter(count = 1) {
        await expect
          .poll(
            async () => {
              const result = await world.db.query<{ count: number }>(
                `WITH RECURSIVE lock_chain(pid) AS (
                  SELECT $1::int
                  UNION
                  SELECT activity.pid FROM pg_stat_activity activity
                  JOIN lock_chain ON lock_chain.pid=ANY(pg_blocking_pids(activity.pid))
                  WHERE activity.wait_event_type='Lock'
                )
                SELECT count(*)::int - 1 AS count FROM lock_chain`,
                [pid],
              );

              return result.rows[0]!.count;
            },
            { timeout: 3000, message: 'The actual command must reach the held trip-row lock' },
          )
          .toBeGreaterThanOrEqual(count);
      },
    };
  } catch (error) {
    await release();
    throw error;
  }
}
