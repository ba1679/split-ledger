import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/index.js';
import { sharedOperationReceipts, trips } from '../../db/schema.js';
import { HttpError, notFound } from '../../http.js';
import { assertActiveTrip } from '../splitting/trip-scope.js';

export type SharingTransaction = Parameters<Parameters<Database['transaction']>[0]>[0];
type Receipt = typeof sharedOperationReceipts.$inferSelect;

export const digest = (value: string) => createHash('sha256').update(value).digest();

export function readReceipt(
  db: Pick<Database, 'select'>,
  actorAccountId: string,
  operationId: string,
) {
  return db
    .select()
    .from(sharedOperationReceipts)
    .where(
      and(
        eq(sharedOperationReceipts.actorAccountId, actorAccountId),
        eq(sharedOperationReceipts.operationId, operationId),
      ),
    )
    .limit(1);
}

export function operationResult(receipt: Receipt) {
  return {
    operationId: receipt.operationId,
    kind: receipt.kind,
    committedAt: receipt.createdAt.toISOString(),
    resourceId: receipt.resultId,
  };
}

export async function replayOperation(
  tx: SharingTransaction,
  actorAccountId: string,
  operationId: string,
  fingerprint: Buffer,
) {
  // Take this second, after the travel row, including for duplicate commands targeting different trips.
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${JSON.stringify([actorAccountId, operationId.toLowerCase()])}, 0))`,
  );
  const [receipt] = await readReceipt(tx, actorAccountId, operationId);

  if (receipt && !receipt.requestFingerprint.equals(fingerprint))
    throw new HttpError(409, 'OPERATION_ID_CONFLICT', '此操作識別碼已用於其他請求。');

  return receipt && operationResult(receipt);
}

export async function ownedSharingCommand<Result>(
  db: Database,
  tripId: string,
  actorId: string,
  operationId: string,
  fingerprint: Buffer,
  mutate: (tx: SharingTransaction) => Promise<Result>,
) {
  return db.transaction(async (tx) => {
    const [trip] = await tx
      .select()
      .from(trips)
      .where(and(eq(trips.id, tripId), eq(trips.ownerId, actorId)))
      .for('update');
    const replay = await replayOperation(tx, actorId, operationId, fingerprint);
    if (replay) return { status: 200, payload: replay } as const;
    if (!trip) throw notFound();
    assertActiveTrip(trip);

    return mutate(tx);
  });
}
