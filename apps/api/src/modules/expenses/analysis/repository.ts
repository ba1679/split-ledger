import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../../../db/index.js';
import { categories, expenses, expenseShares } from '../../../db/schema.js';
import { readTripMemberIds, requireReadableTrip } from '../../splitting/trip-scope.js';
import { aggregateAnalysis } from './service.js';

export interface AnalysisScope {
  tripId: string;
  ownerId: string;
}

export function readExpenseAnalysis(db: Database, { tripId, ownerId: actorId }: AnalysisScope) {
  return db.transaction(
    async (tx) => {
      const trip = await requireReadableTrip(tx, actorId, tripId);
      const { ownerId } = trip;
      const { ownerMemberId, personalMemberId } = await readTripMemberIds(tx, trip);
      const rows = await tx
        .select({
          id: expenses.id,
          currencyCode: expenses.currencyCode,
          minorUnit: expenses.minorUnit,
          amountMinor: expenses.amountMinor,
          categoryId: categories.id,
          categoryName: categories.name,
        })
        .from(expenses)
        .leftJoin(
          categories,
          and(eq(categories.ownerId, expenses.ownerId), eq(categories.id, expenses.categoryId)),
        )
        .where(and(eq(expenses.ownerId, ownerId), eq(expenses.tripId, tripId)));
      // Read each trip's membership set once; both source reads share this transaction's snapshot.
      const shares = await tx
        .select({
          expenseId: expenseShares.expenseId,
          memberIds: sql<
            string[]
          >`array_agg(${expenseShares.memberId} order by ${expenseShares.memberId})`,
        })
        .from(expenseShares)
        .where(and(eq(expenseShares.ownerId, ownerId), eq(expenseShares.tripId, tripId)))
        .groupBy(expenseShares.expenseId);
      const membersByExpense = new Map(shares.map((row) => [row.expenseId, row.memberIds]));
      const sources = rows.map(({ id, categoryId, categoryName, ...row }) => ({
        ...row,
        shareMemberIds: membersByExpense.get(id) ?? [],
        category: categoryId === null ? null : { id: categoryId, name: categoryName! },
      }));

      return {
        tripId,
        ownerMemberId,
        personalMemberId,
        ...aggregateAnalysis(sources, personalMemberId),
      };
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}
