import { and, eq, isNull, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.js';
import { tripMembers, trips, tripShares } from '../../db/schema.js';
import { HttpError, notFound } from '../../http.js';

/** Call only after establishing the owner-scoped trip, preserving foreign/unknown 404s. */
export function assertActiveTrip(trip: { deletedAt: Date | null }): void {
  if (trip.deletedAt !== null) throw new HttpError(409, 'TRIP_TRASHED', '旅行已在垃圾桶。');
}

/** All accounting writers acquire this owner-scoped travel row before child locks or source reads. */
export async function requireOwnedTrip(
  db: Pick<Database, 'select'>,
  ownerId: string,
  tripId: string,
  lock = false,
) {
  const query = db
    .select()
    .from(trips)
    .where(and(eq(trips.ownerId, ownerId), eq(trips.id, tripId)));
  const [trip] = await (lock ? query.for('update') : query);
  if (!trip) throw notFound();
  assertActiveTrip(trip);

  return trip;
}

export function activeShareFor(actorId: string) {
  return and(
    eq(tripShares.tripId, trips.id),
    eq(tripShares.ownerId, trips.ownerId),
    eq(tripShares.accountId, actorId),
    isNull(tripShares.endedAt),
  );
}

export async function requireReadableTrip(
  db: Pick<Database, 'select'>,
  actorId: string,
  tripId: string,
) {
  const [row] = await db
    .select({
      trip: trips,
      share: { id: tripShares.id, linkedMemberId: tripShares.linkedMemberId },
    })
    .from(trips)
    .leftJoin(tripShares, activeShareFor(actorId))
    .where(eq(trips.id, tripId));
  if (!row) throw notFound();
  if (row.trip.ownerId === actorId) {
    assertActiveTrip(row.trip);

    return { ...row.trip, share: null };
  }
  if (!row.share || row.trip.deletedAt) throw notFound();

  return { ...row.trip, share: row.share };
}

export async function readTripMemberIds(
  db: Pick<Database, 'select'>,
  trip: Awaited<ReturnType<typeof requireReadableTrip>>,
) {
  const [owner] = await db
    .select({ id: tripMembers.id })
    .from(tripMembers)
    .where(
      and(
        eq(tripMembers.tripId, trip.id),
        eq(tripMembers.ownerId, trip.ownerId),
        eq(tripMembers.role, 'owner'),
      ),
    );
  if (!owner) throw notFound();

  return {
    ownerMemberId: owner.id,
    personalMemberId: trip.share ? trip.share.linkedMemberId : owner.id,
  };
}

export async function advanceAccountingRevision(
  db: Pick<Database, 'update'>,
  ownerId: string,
  tripId: string,
) {
  await db
    .update(trips)
    .set({ accountingRevision: sql`${trips.accountingRevision} + 1` })
    .where(and(eq(trips.ownerId, ownerId), eq(trips.id, tripId)));
}
