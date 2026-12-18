import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../db/index.js';
import { invalid, HttpError } from '../../http.js';
import { readReceipt } from '../sharing/operations.js';
import { requireReadableTrip } from '../splitting/trip-scope.js';
import { createExpense, validateExpense, readExpense } from '../expenses/index.js';
import type { McpActor } from './dependencies.js';

const id = z.uuid().toLowerCase();

export const expenseSchema = z.strictObject({
  tripId: id,
  item: z.string().trim().min(1),
  amount: z.string().min(1).max(25),
  currencyCode: z.string().regex(/^[A-Z]{3}$/),
  spentOn: z.iso.date(),
  payerMemberId: id,
  shareMemberIds: z
    .array(id)
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length),
  categoryId: id.nullish(),
});

function mac(secret: string, body: string) {
  return createHmac('sha256', secret)
    .update('mcp-expense-v1.' + body)
    .digest('base64url');
}

export async function prepare(db: Database, actor: McpActor, secret: string, input: unknown) {
  const normalizedExpense = expenseSchema.parse(input);
  const { tripId } = normalizedExpense;
  await db.transaction(
    async (tx) => {
      const trip = await requireReadableTrip(tx, actor.actorId, tripId);
      await validateExpense(tx, trip, normalizedExpense);
    },
    { isolationLevel: 'repeatable read' },
  );
  const operationId = randomUUID(),
    expenseId = randomUUID();
  const body = Buffer.from(
    JSON.stringify({
      actorId: actor.actorId,
      connectionId: actor.connectionId,
      operationId,
      expenseId,
      normalizedExpense,
    }),
  ).toString('base64url');

  return {
    tripId,
    operationId,
    expenseId,
    normalizedExpense,
    commitToken: body + '.' + mac(secret, body),
  };
}

export async function submit(
  db: Database,
  actor: McpActor,
  secret: string,
  { operationId, commitToken }: { operationId: string; commitToken: string },
) {
  const [body, sig, extra] = commitToken.split('.');
  if (
    !body ||
    !sig ||
    extra !== undefined ||
    !/^[-\w]{43}$/.test(sig) ||
    !timingSafeEqual(Buffer.from(sig), Buffer.from(mac(secret, body)))
  )
    throw invalid();
  const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  if (
    claims.actorId !== actor.actorId ||
    claims.connectionId !== actor.connectionId ||
    claims.operationId !== operationId
  )
    throw invalid();
  const { tripId, ...fields } = expenseSchema.parse(claims.normalizedExpense);
  const saved = await createExpense(
    db,
    actor.actorId,
    { tripId },
    { 'x-operation-id': operationId },
    { id: id.parse(claims.expenseId), ...fields },
    'require-current-access',
  );
  if (saved.status === 201) return { operationId, outcome: 'committed', expense: saved.payload };

  return operation(db, actor.actorId, tripId, operationId);
}

export function operation(db: Database, actorId: string, tripId: string, operationId: string) {
  return db.transaction(
    async (tx) => {
      const trip = await requireReadableTrip(tx, actorId, tripId);
      const [receipt] = await readReceipt(tx, actorId, operationId);
      if (
        !receipt ||
        receipt.tripId !== trip.id ||
        receipt.kind !== 'create_expense' ||
        !receipt.resultId
      )
        return { operationId, outcome: 'pending' };
      const committed = { operationId, outcome: 'committed' };
      try {
        const expense = await readExpense(tx, trip.ownerId, trip.id, receipt.resultId);

        return expense.revision === '0' ? { ...committed, expense } : committed;
      } catch (e) {
        if (e instanceof HttpError && e.statusCode === 404) return committed;
        throw e;
      }
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}
