import { readSplittingCalculation } from '../splitting/calculation.js';
import { settlementArrangements } from '../settlement/arrangements.js';
import { memberDisplayNames } from '../members/email-hint.js';
import { prepare, submit, operation, expenseSchema } from './expenses.js';
import { McpServer } from '@modelcontextprotocol/server';
import { and, eq, isNotNull, isNull, or } from 'drizzle-orm';
import { z } from 'zod';
import { tripMembers, trips, tripShares } from '../../db/schema.js';
import { HttpError } from '../../http.js';
import { activeShareFor, readTripMemberIds, requireReadableTrip } from '../splitting/trip-scope.js';
import type { McpDependencies, McpActor } from './dependencies.js';

type Context = Pick<McpDependencies, 'db'> & { secret: string };
const snapshot = { accessMode: 'read only', isolationLevel: 'repeatable read' } as const;

async function identity(tx: Pick<Context['db'], 'select'>, actorId: string, tripId: string) {
  const trip = await requireReadableTrip(tx, actorId, tripId);
  const { personalMemberId } = await readTripMemberIds(tx, trip);

  return { trip, personalMemberId };
}

async function result(action: () => Promise<unknown>) {
  try {
    const data = await action();
    const payload = {
      status:
        data && typeof data === 'object' && 'outcome' in data && data.outcome === 'pending'
          ? 'pending'
          : 'success',
      data,
    };

    return {
      structuredContent: payload,
      content: [{ type: 'text' as const, text: JSON.stringify(payload) }],
    };
  } catch (error) {
    if (!(error instanceof HttpError || error instanceof z.ZodError)) {
      // Storage or transport failure does not establish that a write failed.
      const pending = { status: 'pending' };

      return {
        structuredContent: pending,
        content: [{ type: 'text' as const, text: JSON.stringify(pending) }],
      };
    }
    const payload = {
      status: 'rejected',
      code: error instanceof HttpError ? error.code : 'VALIDATION_ERROR',
    };

    return {
      isError: true,
      structuredContent: payload,
      content: [{ type: 'text' as const, text: JSON.stringify(payload) }],
    };
  }
}

export function tools({ db, secret }: Context, actor: McpActor) {
  const { actorId } = actor;
  const server = new McpServer({ name: 'split-ledger', version: '1' });
  const annotations = { readOnlyHint: true, openWorldHint: false };
  server.registerTool(
    'list_authorized_trips',
    {
      description: 'List accessible active trips. Ask which trip when ambiguous.',
      annotations,
      inputSchema: z.strictObject({}),
    },
    async () =>
      result(async () => ({
        trips: await db
          .select({
            id: trips.id,
            name: trips.name,
            startDate: trips.startDate,
            endDate: trips.endDate,
          })
          .from(trips)
          .leftJoin(tripShares, activeShareFor(actorId))
          .where(
            and(isNull(trips.deletedAt), or(eq(trips.ownerId, actorId), isNotNull(tripShares.id))),
          ),
      })),
  );
  server.registerTool(
    'list_trip_members',
    {
      description:
        'List active members and the current user’s linked member. Never infer identity by name.',
      annotations,
      inputSchema: z.strictObject({ tripId: z.uuid() }),
    },
    async ({ tripId }) =>
      result(() =>
        db.transaction(async (tx) => {
          const { trip, personalMemberId } = await identity(tx, actorId, tripId);
          const members = await tx
            .select({ id: tripMembers.id, name: tripMembers.name })
            .from(tripMembers)
            .where(and(eq(tripMembers.tripId, trip.id), eq(tripMembers.isActive, true)));

          return {
            tripId: trip.id,
            members,
            personalMemberId: members.some((m) => m.id === personalMemberId)
              ? personalMemberId
              : null,
          };
        }, snapshot),
      ),
  );
  server.registerTool(
    'prepare_expense',
    {
      description:
        'Only for an explicit expense request. Ask about ambiguous or missing fields. Requires tripId, item, decimal amount as text, currencyCode, spentOn, payerMemberId and shareMemberIds. Does not save. Keep the returned operation and token.',
      annotations,
      inputSchema: expenseSchema.partial(),
    },
    async (input) => result(() => prepare(db, actor, secret, input)),
  );
  server.registerTool(
    'submit_expense',
    {
      description:
        'Writes one prepared expense. Wait for required user approval. For unknown results check the original operation first. Retry only with the same token and operation.',
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      inputSchema: z.strictObject({ operationId: z.uuid(), commitToken: z.string() }),
    },
    async (input) => result(() => submit(db, actor, secret, input)),
  );
  server.registerTool(
    'get_expense_operation',
    {
      description: 'Check the original expense operation. Pending does not mean the write failed.',
      annotations,
      inputSchema: z.strictObject({ tripId: z.uuid(), operationId: z.uuid() }),
    },
    async (input) => result(() => operation(db, actor.actorId, input.tripId, input.operationId)),
  );
  server.registerTool(
    'get_my_payables',
    {
      description:
        'Read only the current user’s latest payment obligations in each original currency. If not linked ask them to link their member.',
      annotations,
      inputSchema: z.strictObject({ tripId: z.uuid() }),
    },
    async ({ tripId }) =>
      result(() =>
        db.transaction(async (tx) => {
          const { trip, personalMemberId } = await identity(tx, actorId, tripId);
          const { members, calculated } = await readSplittingCalculation(tx, trip.ownerId, trip.id);
          const labels = await memberDisplayNames(tx, members);
          const names = new Map(members.map((m) => [m.id, labels.get(m.id) ?? m.name]));
          const linked = members.some((m) => m.id === personalMemberId && m.isActive);
          const payables = linked
            ? settlementArrangements(secret, trip.ownerId, trip.id, trip, calculated)
                .filter((a) => a.debtorMemberId === personalMemberId)
                .map(({ creditorMemberId, currencyCode, amount }) => ({
                  creditorMemberId,
                  creditorName: names.get(creditorMemberId),
                  currencyCode,
                  amount,
                }))
            : [];

          return {
            tripId: trip.id,
            accountingRevision: trip.accountingRevision.toString(),
            identityStatus: linked ? 'linked' : 'not_linked',
            payables,
          };
        }, snapshot),
      ),
  );

  return server;
}
