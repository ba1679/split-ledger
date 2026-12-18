import { Type, type Static } from '@sinclair/typebox';
import { and, eq, isNull } from 'drizzle-orm';
import type { Database } from '../../db/index.js';
import { expenses, sharedOperationReceipts, trips, tripShares } from '../../db/schema.js';
import { HttpError, invalid, notFound, Timestamp, Uuid } from '../../http.js';
import { digest, replayOperation, type SharingTransaction } from '../sharing/operations.js';
import { requireReadableTrip } from '../splitting/trip-scope.js';

export const ExpenseWriteHeaders = Type.Object({
  'x-operation-id': Type.Optional(Uuid),
  'x-expected-expense-revision': Type.Optional(Type.String({ pattern: '^(?:0|[1-9][0-9]*)$' })),
});
type Headers = Static<typeof ExpenseWriteHeaders>;

export const ReceiptResponse = Type.Object(
  {
    operationId: Uuid,
    kind: Type.String(),
    committedAt: Timestamp,
    resourceId: Type.Union([Uuid, Type.Null()]),
  },
  { additionalProperties: false },
);

function assertExpenseRevision(headers: Headers, revision: bigint, shared: boolean) {
  const expected = headers['x-expected-expense-revision'];
  if (expected === undefined) {
    if (shared) throw invalid('請提供支出版本。');

    return;
  }
  if (BigInt(expected) !== revision)
    throw new HttpError(409, 'EXPENSE_REVISION_CONFLICT', '支出已變更，請重新載入。');
}

export async function requireEditableExpense(
  tx: SharingTransaction,
  trip: Awaited<ReturnType<typeof requireReadableTrip>>,
  expenseId: string,
  headers: Headers,
  shared: boolean,
) {
  const scope = and(
    eq(expenses.ownerId, trip.ownerId),
    eq(expenses.tripId, trip.id),
    eq(expenses.id, expenseId),
  );
  const [prior] = await tx.select().from(expenses).where(scope).for('update');
  if (!prior) throw notFound();
  if (shared && !headers['x-operation-id']) throw invalid('請提供操作識別碼。');
  assertExpenseRevision(headers, prior.revision, shared);

  return { scope, prior };
}

type ExpenseKind = 'create_expense' | 'update_expense' | 'delete_expense';
type Mutation<Payload, Status extends 200 | 201 | 204> = (
  tx: SharingTransaction,
  trip: Awaited<ReturnType<typeof requireReadableTrip>>,
  shared: boolean,
) => Promise<{ status: Status; payload: Payload; resourceId: string | null }>;

export function expenseCommand<Payload, Status extends 200 | 201 | 204>(
  db: Database,
  actorId: string,
  params: { tripId: string; expenseId?: string },
  headers: Headers,
  kind: ExpenseKind,
  payload: Record<string, unknown>,
  mutate: Mutation<Payload, Status>,
  replayPolicy: 'receipt' | 'require-current-access' = 'receipt',
) {
  const tripId = params.tripId.toLowerCase();
  const operationId = headers['x-operation-id'];
  const fingerprint = digest(
    JSON.stringify([
      kind,
      tripId,
      params.expenseId?.toLowerCase(),
      headers['x-expected-expense-revision'],
      Object.entries(payload).sort(([left], [right]) => left.localeCompare(right)),
    ]),
  );

  return db.transaction(async (tx) => {
    await tx.select({ id: trips.id }).from(trips).where(eq(trips.id, tripId)).for('update');
    const current =
      replayPolicy === 'require-current-access'
        ? await requireReadableTrip(tx, actorId, tripId)
        : undefined;
    if (operationId) {
      const replay = await replayOperation(tx, actorId, operationId, fingerprint);
      if (replay) return { status: 200, payload: replay } as const;
    }

    const trip = current ?? (await requireReadableTrip(tx, actorId, tripId));
    const shared =
      trip.share !== null ||
      (
        await tx
          .select({ id: tripShares.id })
          .from(tripShares)
          .where(
            and(
              eq(tripShares.tripId, trip.id),
              eq(tripShares.ownerId, trip.ownerId),
              isNull(tripShares.endedAt),
            ),
          )
          .limit(1)
      ).length > 0;
    const result = await mutate(tx, trip, shared);
    if (operationId) {
      await tx.insert(sharedOperationReceipts).values({
        actorAccountId: actorId,
        operationId,
        tripId,
        kind,
        requestFingerprint: fingerprint,
        resultId: result.resourceId,
      });
    }

    return result;
  });
}
