import { Type, type Static } from '@sinclair/typebox';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import { and, asc, desc, eq, exists, inArray, sql } from 'drizzle-orm';
import {
  combineMoney,
  formatMoney,
  parseMoney,
  rescaleMoney,
  rational,
  exactAmount,
} from '@split-ledger/shared';
import type { Database } from '../../db/index.js';
import { expenses, expenseShares, categories, tripMembers, currencies } from '../../db/schema.js';
import { Uuid, Timestamp, ErrorResponse, HttpError, invalid, notFound } from '../../http.js';
import {
  requireReadableTrip,
  readTripMemberIds,
  advanceAccountingRevision,
} from '../splitting/trip-scope.js';
import { ExactAmountSchema } from '../splitting/http-schema.js';
import { decodeExpenseCursor, encodeExpenseCursor } from '../../pagination.js';
import { requireUser, type Auth, type AuthConfig } from '../auth/index.js';
import { personalTotals } from './personal-totals.js';
import {
  expenseCommand,
  ExpenseWriteHeaders,
  ReceiptResponse,
  requireEditableExpense,
} from './write-scope.js';
import { registerAnalysisRoutes } from './analysis/index.js';

const TripParams = Type.Object({ tripId: Uuid }, { additionalProperties: false });
const Params = Type.Object({ tripId: Uuid, expenseId: Uuid }, { additionalProperties: false });
const CurrencyCode = Type.String({ pattern: '^[A-Z]{3}$' });
const Amount = Type.String({ minLength: 1, maxLength: 25 });
const SpentOn = Type.String({ format: 'date' });
const CategoryId = Type.Union([Uuid, Type.Null()]);
const Create = Type.Object(
  {
    id: Uuid,
    item: Type.String(),
    amount: Amount,
    currencyCode: CurrencyCode,
    spentOn: SpentOn,
    categoryId: Type.Optional(CategoryId),
    payerMemberId: Type.Optional(Uuid),
    shareMemberIds: Type.Optional(Type.Array(Uuid, { minItems: 1, uniqueItems: true })),
  },
  { additionalProperties: false },
);
const Patch = Type.Object(
  {
    item: Type.Optional(Type.String()),
    amount: Type.Optional(Amount),
    currencyCode: Type.Optional(CurrencyCode),
    spentOn: Type.Optional(SpentOn),
    categoryId: Type.Optional(CategoryId),
    payerMemberId: Type.Optional(Uuid),
    shareMemberIds: Type.Optional(Type.Array(Uuid, { minItems: 1, uniqueItems: true })),
  },
  { additionalProperties: false, minProperties: 1 },
);
const Query = Type.Object(
  {
    limit: Type.Optional(Type.String({ pattern: '^[1-9][0-9]*$' })),
    cursor: Type.Optional(Type.String({ minLength: 1, maxLength: 2048 })),
  },
  { additionalProperties: false },
);
const Expense = Type.Object(
  {
    id: Uuid,
    tripId: Uuid,
    item: Type.String(),
    amount: Type.String(),
    currencyCode: CurrencyCode,
    minorUnit: Type.Integer({ minimum: 0, maximum: 4 }),
    spentOn: SpentOn,
    category: Type.Union([
      Type.Object({ id: Uuid, name: Type.String() }, { additionalProperties: false }),
      Type.Null(),
    ]),
    payerMemberId: Uuid,
    creatorAccountId: Type.String(),
    revision: Type.String({ pattern: '^(?:0|[1-9][0-9]*)$' }),
    shares: Type.Array(
      Type.Object({ memberId: Uuid, amount: ExactAmountSchema }, { additionalProperties: false }),
      { minItems: 1 },
    ),
    createdAt: Timestamp,
    updatedAt: Timestamp,
  },
  { additionalProperties: false },
);
const Totals = Type.Object(
  {
    totals: Type.Array(
      Type.Object(
        {
          currencyCode: CurrencyCode,
          amount: Type.String(),
          minorUnit: Type.Integer({ minimum: 0, maximum: 4 }),
        },
        { additionalProperties: false },
      ),
    ),
  },
  { additionalProperties: false },
);
const PersonalTotals = Type.Object(
  {
    totals: Type.Array(
      Type.Object(
        { currencyCode: CurrencyCode, amount: ExactAmountSchema },
        { additionalProperties: false },
      ),
    ),
  },
  { additionalProperties: false },
);
const projection = {
  payerMemberId: expenses.payerMemberId,
  creatorAccountId: expenses.creatorAccountId,
  revision: expenses.revision,
  shareMemberIds: sql<
    string[]
  >`ARRAY(SELECT member_id FROM expense_shares WHERE owner_id=${expenses.ownerId} AND trip_id=${expenses.tripId} AND expense_id=${expenses.id} ORDER BY member_id)`,
  id: expenses.id,
  tripId: expenses.tripId,
  item: expenses.item,
  amountMinor: expenses.amountMinor,
  currencyCode: expenses.currencyCode,
  minorUnit: expenses.minorUnit,
  spentOn: expenses.spentOn,
  categoryId: categories.id,
  categoryName: categories.name,
  createdAt: expenses.createdAt,
  updatedAt: expenses.updatedAt,
};
const categoryJoin = and(
  eq(categories.ownerId, expenses.ownerId),
  eq(categories.id, expenses.categoryId),
);
type ExpenseRow = {
  creatorAccountId: string;
  revision: bigint;
  payerMemberId: string;
  shareMemberIds: string[];
  id: string;
  tripId: string;
  item: string;
  amountMinor: bigint;
  currencyCode: string;
  minorUnit: number;
  spentOn: string;
  categoryId: string | null;
  categoryName: string | null;
  createdAt: Date;
  updatedAt: Date;
};

function view(row: ExpenseRow) {
  const { amountMinor, categoryId, categoryName, shareMemberIds, ...rest } = row;

  return {
    ...rest,
    revision: row.revision.toString(),
    amount: formatMoney(amountMinor, row.minorUnit),
    shares: shareMemberIds.map((memberId) => ({
      memberId,
      amount: exactAmount(rational(amountMinor, BigInt(shareMemberIds.length)), row.minorUnit),
    })),
    category: categoryId ? { id: categoryId, name: categoryName! } : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export { formatMoney as formatAmount } from '@split-ledger/shared';

export async function readExpense(
  db: Pick<Database, 'select'>,
  ownerId: string,
  tripId: string,
  expenseId: string,
) {
  const [row] = await db
    .select(projection)
    .from(expenses)
    .leftJoin(categories, categoryJoin)
    .where(
      and(eq(expenses.ownerId, ownerId), eq(expenses.tripId, tripId), eq(expenses.id, expenseId)),
    );

  if (!row) throw notFound();

  return view(row);
}

function expenseTripScope(trip: { id: string; ownerId: string }) {
  return and(eq(expenses.ownerId, trip.ownerId), eq(expenses.tripId, trip.id));
}

async function readRecentExpenseOptions(
  tx: Pick<Database, 'select' | 'selectDistinctOn'>,
  trip: { id: string; ownerId: string },
) {
  const byItem = tx
    .selectDistinctOn([expenses.item, expenses.categoryId], {
      id: expenses.id,
      createdAt: expenses.createdAt,
      item: expenses.item,
      categoryId: sql<string | null>`${categories.id}`.as('category_id'),
      categoryName: sql<string | null>`${categories.name}`.as('category_name'),
    })
    .from(expenses)
    .leftJoin(categories, categoryJoin)
    .where(expenseTripScope(trip))
    .orderBy(expenses.item, expenses.categoryId, desc(expenses.createdAt), desc(expenses.id))
    .as('recent_items');
  const byCurrency = tx
    .selectDistinctOn([expenses.currencyCode], {
      id: expenses.id,
      createdAt: expenses.createdAt,
      code: expenses.currencyCode,
    })
    .from(expenses)
    .innerJoin(
      currencies,
      and(eq(expenses.currencyCode, currencies.code), eq(currencies.isSelectable, true)),
    )
    .where(expenseTripScope(trip))
    .orderBy(expenses.currencyCode, desc(expenses.createdAt), desc(expenses.id))
    .as('recent_currencies');
  const items = await tx
    .select({
      item: byItem.item,
      categoryId: byItem.categoryId,
      categoryName: byItem.categoryName,
    })
    .from(byItem)
    .orderBy(desc(byItem.createdAt), desc(byItem.id))
    .limit(5);
  const codes = await tx
    .select({ code: byCurrency.code })
    .from(byCurrency)
    .orderBy(desc(byCurrency.createdAt), desc(byCurrency.id))
    .limit(3);

  return {
    items: items.map(({ item, categoryId, categoryName }) => ({
      item,
      category: categoryId && categoryName !== null ? { id: categoryId, name: categoryName } : null,
    })),
    currencies: codes.map(({ code }) => code),
  };
}

async function requireCategory(
  db: Pick<Database, 'select'>,
  trip: Awaited<ReturnType<typeof requireReadableTrip>>,
  categoryId: string | null,
) {
  if (categoryId === null) return;

  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(
      and(
        eq(categories.ownerId, trip.ownerId),
        eq(categories.id, categoryId),
        trip.share
          ? exists(
              db
                .select({ id: expenses.id })
                .from(expenses)
                .where(
                  and(
                    eq(expenses.ownerId, trip.ownerId),
                    eq(expenses.tripId, trip.id),
                    eq(expenses.categoryId, categoryId),
                  ),
                ),
            )
          : undefined,
      ),
    )
    .for('key share');

  if (!category) throw notFound();
}

async function currencyPrecision(db: Pick<Database, 'select'>, code: string) {
  const [currency] = await db
    .select({ minorUnit: currencies.minorUnit })
    .from(currencies)
    .where(and(eq(currencies.code, code), eq(currencies.isSelectable, true)))
    .for('share');

  if (!currency) throw invalid('請選擇可用幣別。', 'currencyCode');

  return currency.minorUnit;
}

function validItem(value: string) {
  const item = value.trim();

  if (!item) throw invalid('請填寫支出項目。', 'item');

  return item;
}

function monetary<T>(operation: () => T): T {
  try {
    return operation();
  } catch (error) {
    if (error instanceof RangeError)
      throw invalid('請輸入符合幣別位數與範圍的正數金額。', 'amount');

    throw error;
  }
}

export function registerExpenseRoutes(
  app: FastifyInstance,
  db: Database,
  auth: Auth,
  config: AuthConfig,
) {
  registerAnalysisRoutes(app, db, auth);
  const api = app.withTypeProvider<TypeBoxTypeProvider>();

  api.get(
    '/api/trips/:tripId/recent-expense-options',
    {
      schema: {
        params: TripParams,
        response: {
          200: Type.Object({
            items: Type.Array(
              Type.Object({
                item: Type.String({ minLength: 1 }),
                category: Type.Union([Type.Object({ id: Uuid, name: Type.String() }), Type.Null()]),
              }),
              { maxItems: 5 },
            ),
            currencies: Type.Array(CurrencyCode, { maxItems: 3, uniqueItems: true }),
          }),
          400: ErrorResponse,
          401: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      reply.header('Cache-Control', 'private, no-store');

      return db.transaction(
        async (tx) => {
          const trip = await requireReadableTrip(tx, actor.id, request.params.tripId);

          return readRecentExpenseOptions(tx, trip);
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  api.get(
    '/api/trips/:tripId/expense-category-options',
    {
      schema: {
        params: TripParams,
        response: {
          200: Type.Object({
            items: Type.Array(Type.Object({ id: Uuid, name: Type.String() })),
          }),
          400: ErrorResponse,
          401: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      reply.header('Cache-Control', 'private, no-store');

      return db.transaction(
        async (tx) => {
          const trip = await requireReadableTrip(tx, actor.id, request.params.tripId);
          const items = await tx
            .selectDistinct({ id: categories.id, name: categories.name })
            .from(expenses)
            .innerJoin(categories, categoryJoin)
            .where(expenseTripScope(trip))
            .orderBy(asc(categories.name), asc(categories.id));

          return { items };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  api.get(
    '/api/trips/:tripId/expenses',
    {
      schema: {
        params: TripParams,
        querystring: Query,
        response: {
          200: Type.Object({
            items: Type.Array(Expense),
            nextCursor: Type.Union([Type.String(), Type.Null()]),
            totalCount: Type.Integer({ minimum: 0 }),
          }),
          400: ErrorResponse,
          401: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const user = await requireUser(auth, request, reply);
      const tripId = request.params.tripId;
      const limit = request.query.limit === undefined ? 50 : Number(request.query.limit);

      if (!Number.isSafeInteger(limit) || limit > 100)
        throw invalid('每頁筆數須為 1 到 100 的整數。');

      const cursor = request.query.cursor
        ? decodeExpenseCursor(request.query.cursor, user.id, tripId, config.secret)
        : undefined;

      return db.transaction(
        async (tx) => {
          const trip = await requireReadableTrip(tx, user.id, tripId);
          const owner = and(eq(expenses.ownerId, trip.ownerId), eq(expenses.tripId, tripId));
          const [count] = await tx
            .select({ value: sql<number>`count(*)::int` })
            .from(expenses)
            .where(owner);
          const rows = await tx
            .select(projection)
            .from(expenses)
            .leftJoin(categories, categoryJoin)
            .where(
              and(
                owner,
                cursor
                  ? sql`(${expenses.spentOn},${expenses.id}) < (${cursor.spentOn}::date,${cursor.id}::uuid)`
                  : undefined,
              ),
            )
            .orderBy(desc(expenses.spentOn), desc(expenses.id))
            .limit(limit + 1);
          const page = rows.slice(0, limit);
          const last = page.at(-1);

          return {
            items: page.map(view),
            totalCount: count!.value,
            nextCursor:
              rows.length > limit && last
                ? encodeExpenseCursor(
                    {
                      owner: user.id,
                      scope: 'expenses',
                      tripId,
                      spentOn: last.spentOn,
                      id: last.id,
                    },
                    config.secret,
                  )
                : null,
          };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  api.get(
    '/api/trips/:tripId/totals',
    {
      schema: {
        params: TripParams,
        querystring: Type.Object(
          { scope: Type.Optional(Type.Union([Type.Literal('all'), Type.Literal('personal')])) },
          { additionalProperties: false },
        ),
        response: {
          200: Type.Union([Totals, PersonalTotals]),
          401: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const user = await requireUser(auth, request, reply);

      return db.transaction(
        async (tx) => {
          const trip = await requireReadableTrip(tx, user.id, request.params.tripId);
          if (request.query.scope === 'personal') {
            const { personalMemberId } = await readTripMemberIds(tx, trip);
            if (personalMemberId === null) return { totals: [] };
            const sources = await tx
              .select({
                currencyCode: expenses.currencyCode,
                minorUnit: expenses.minorUnit,
                amountMinor: expenses.amountMinor,
                shareMemberIds: projection.shareMemberIds,
              })
              .from(expenses)
              .where(
                and(eq(expenses.ownerId, trip.ownerId), eq(expenses.tripId, request.params.tripId)),
              );

            return { totals: personalTotals(sources, personalMemberId) };
          }
          const rows = await tx
            .select({
              currencyCode: expenses.currencyCode,
              minorUnit: expenses.minorUnit,
              amountMinor: sql<string>`sum(${expenses.amountMinor})::text`,
            })
            .from(expenses)
            .where(
              and(eq(expenses.ownerId, trip.ownerId), eq(expenses.tripId, request.params.tripId)),
            )
            .groupBy(expenses.currencyCode, expenses.minorUnit);

          return {
            totals: combineMoney(
              rows.map((row) => ({ ...row, amountMinor: BigInt(row.amountMinor) })),
            ),
          };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  api.post(
    '/api/trips/:tripId/expenses',
    {
      schema: {
        params: TripParams,
        body: Create,
        headers: ExpenseWriteHeaders,
        response: {
          201: Expense,
          200: ReceiptResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const user = await requireUser(auth, request, reply);
      const outcome = await createExpense(
        db,
        user.id,
        request.params,
        request.headers,
        request.body,
      );

      return reply.code(outcome.status).send(outcome.payload);
    },
  );

  api.get(
    '/api/trips/:tripId/expenses/:expenseId',
    {
      schema: {
        params: Params,
        response: { 200: Expense, 401: ErrorResponse, 404: ErrorResponse, 409: ErrorResponse },
      },
    },
    async (request, reply) => {
      const user = await requireUser(auth, request, reply);

      return db.transaction(
        async (tx) => {
          const trip = await requireReadableTrip(tx, user.id, request.params.tripId);

          return readExpense(tx, trip.ownerId, request.params.tripId, request.params.expenseId);
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  api.patch(
    '/api/trips/:tripId/expenses/:expenseId',
    {
      schema: {
        params: Params,
        body: Patch,
        headers: ExpenseWriteHeaders,
        response: {
          200: Type.Union([Expense, ReceiptResponse]),
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const user = await requireUser(auth, request, reply);
      const input = request.body;

      const outcome = await expenseCommand(
        db,
        user.id,
        request.params,
        request.headers,
        'update_expense',
        input,
        async (tx, trip, shared) => {
          const { scope, prior } = await requireEditableExpense(
            tx,
            trip,
            request.params.expenseId,
            request.headers,
            shared,
          );

          // Only explicitly supplied references need to be active; omitted historical ones survive.
          const memberIds = [
            ...new Set([
              ...(input.payerMemberId === undefined ? [] : [input.payerMemberId]),
              ...(input.shareMemberIds ?? []),
            ]),
          ];
          if (memberIds.length > 0) {
            const members = await tx
              .select({ id: tripMembers.id, isActive: tripMembers.isActive })
              .from(tripMembers)
              .where(
                and(
                  eq(tripMembers.ownerId, trip.ownerId),
                  eq(tripMembers.tripId, request.params.tripId),
                  inArray(tripMembers.id, memberIds),
                ),
              );
            if (members.length !== memberIds.length) throw notFound();
            if (members.some((member) => !member.isActive)) throw invalid('請選擇啟用的成員。');
          }

          const categoryId = input.categoryId === undefined ? prior.categoryId : input.categoryId;

          await requireCategory(tx, trip, categoryId);
          const currencyCode = input.currencyCode ?? prior.currencyCode;
          const changedCurrency = currencyCode !== prior.currencyCode;
          const minorUnit = changedCurrency
            ? await currencyPrecision(tx, currencyCode)
            : prior.minorUnit;
          const amountMinor = monetary(() =>
            input.amount !== undefined
              ? parseMoney(input.amount, minorUnit, currencyCode)
              : changedCurrency
                ? rescaleMoney(prior.amountMinor, prior.minorUnit, minorUnit)
                : prior.amountMinor,
          );

          await tx
            .update(expenses)
            .set({
              categoryId,
              item: input.item === undefined ? prior.item : validItem(input.item),
              spentOn: input.spentOn ?? prior.spentOn,
              currencyCode,
              minorUnit,
              amountMinor,
              payerMemberId: input.payerMemberId ?? prior.payerMemberId,
              updatedAt: new Date(),
              revision: prior.revision + 1n,
            })
            .where(scope);

          if (input.shareMemberIds !== undefined) {
            await tx
              .delete(expenseShares)
              .where(
                and(
                  eq(expenseShares.ownerId, trip.ownerId),
                  eq(expenseShares.tripId, request.params.tripId),
                  eq(expenseShares.expenseId, request.params.expenseId),
                ),
              );
            await tx.insert(expenseShares).values(
              input.shareMemberIds.map((memberId) => ({
                ownerId: trip.ownerId,
                tripId: request.params.tripId,
                expenseId: request.params.expenseId,
                memberId,
              })),
            );
          }

          await advanceAccountingRevision(tx, trip.ownerId, request.params.tripId);

          return {
            status: 200,
            payload: await readExpense(
              tx,
              trip.ownerId,
              request.params.tripId,
              request.params.expenseId,
            ),
            resourceId: prior.id,
          } as const;
        },
      );

      return reply.code(outcome.status).send(outcome.payload);
    },
  );

  api.delete(
    '/api/trips/:tripId/expenses/:expenseId',
    {
      schema: {
        params: Params,
        headers: ExpenseWriteHeaders,
        response: {
          204: Type.Null(),
          200: ReceiptResponse,
          400: ErrorResponse,
          401: ErrorResponse,
          403: ErrorResponse,
          404: ErrorResponse,
          409: ErrorResponse,
        },
      },
    },
    async (request, reply) => {
      const user = await requireUser(auth, request, reply);
      const outcome = await expenseCommand(
        db,
        user.id,
        request.params,
        request.headers,
        'delete_expense',
        {},
        async (tx, trip, shared) => {
          const { scope } = await requireEditableExpense(
            tx,
            trip,
            request.params.expenseId,
            request.headers,
            shared,
          );
          await tx.delete(expenses).where(scope);
          await advanceAccountingRevision(tx, trip.ownerId, trip.id);

          return { status: 204, payload: null, resourceId: null } as const;
        },
      );

      return reply.code(outcome.status).send(outcome.payload);
    },
  );
}

export async function validateExpense(
  tx: Pick<Database, 'select'>,
  trip: Awaited<ReturnType<typeof requireReadableTrip>>,
  input: Omit<Static<typeof Create>, 'id'>,
) {
  if (trip.share && (input.payerMemberId === undefined || input.shareMemberIds === undefined))
    throw invalid('請同時選擇付款人與分攤成員。');
  const [owner] = await tx
    .select({ id: tripMembers.id })
    .from(tripMembers)
    .where(
      and(
        eq(tripMembers.ownerId, trip.ownerId),
        eq(tripMembers.tripId, trip.id),
        eq(tripMembers.role, 'owner'),
      ),
    );
  if (!owner) throw notFound();
  const payerMemberId = input.payerMemberId ?? owner.id;
  const shareMemberIds = input.shareMemberIds ?? [owner.id];
  const memberIds = [...new Set([payerMemberId, ...shareMemberIds])];
  const members = await tx
    .select()
    .from(tripMembers)
    .where(
      and(
        eq(tripMembers.ownerId, trip.ownerId),
        eq(tripMembers.tripId, trip.id),
        inArray(tripMembers.id, memberIds),
      ),
    );
  if (members.length !== memberIds.length) throw notFound();
  if (members.some((member) => !member.isActive)) throw invalid('請選擇啟用的成員。');
  const categoryId = input.categoryId ?? null;

  await requireCategory(tx, trip, categoryId);
  const minorUnit = await currencyPrecision(tx, input.currencyCode);
  const amountMinor = monetary(() => parseMoney(input.amount, minorUnit, input.currencyCode));

  return { payerMemberId, shareMemberIds, categoryId, amountMinor, minorUnit };
}

export function createExpense(
  db: Database,
  actorId: string,
  params: { tripId: string },
  headers: Static<typeof ExpenseWriteHeaders>,
  input: Static<typeof Create>,
  replayPolicy: 'receipt' | 'require-current-access' = 'receipt',
) {
  if ((input.payerMemberId === undefined) !== (input.shareMemberIds === undefined))
    throw invalid('請同時選擇付款人與分攤成員。');

  return expenseCommand(
    db,
    actorId,
    params,
    headers,
    'create_expense',
    input,
    async (tx, trip, shared) => {
      if (shared && !headers['x-operation-id']) throw invalid('請提供操作識別碼。');
      const { payerMemberId, shareMemberIds, categoryId, amountMinor, minorUnit } =
        await validateExpense(tx, trip, input);
      const [created] = await tx
        .insert(expenses)
        .values({
          id: input.id,
          ownerId: trip.ownerId,
          creatorAccountId: actorId,
          tripId: params.tripId,
          categoryId,
          payerMemberId,
          item: validItem(input.item),
          amountMinor,
          minorUnit,
          currencyCode: input.currencyCode,
          spentOn: input.spentOn,
        })
        .onConflictDoNothing()
        .returning({ id: expenses.id });

      if (!created)
        throw new HttpError(409, 'ID_CONFLICT', '這次建立的識別碼已被使用，請重新確認。');

      await tx.insert(expenseShares).values(
        shareMemberIds.map((memberId) => ({
          ownerId: trip.ownerId,
          tripId: params.tripId,
          expenseId: created.id,
          memberId,
        })),
      );
      await advanceAccountingRevision(tx, trip.ownerId, params.tripId);

      return {
        status: 201,
        payload: await readExpense(tx, trip.ownerId, params.tripId, created.id),
        resourceId: created.id,
      } as const;
    },
    replayPolicy,
  );
}
