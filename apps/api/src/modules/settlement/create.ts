import { Type } from '@sinclair/typebox';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import { and, eq, inArray } from 'drizzle-orm';
import { parseMoney, rational, classifyArrangementPayment } from '@split-ledger/shared';
import {
  currencies,
  repayments,
  settlements,
  settlementAdjustments,
  tripMembers,
  trips,
} from '../../db/schema.js';
import { ErrorResponse, HttpError, Uuid, invalid, notFound } from '../../http.js';
import { requireUser } from '../auth/index.js';
import { readSplittingCalculation } from '../splitting/calculation.js';
import type { SplittingModuleDependencies } from '../splitting/dependencies.js';
import { ExactAmountSchema } from '../splitting/http-schema.js';
import { advanceAccountingRevision, requireReadableTrip } from '../splitting/trip-scope.js';
import { settlementArrangements } from './arrangements.js';
import { SettlementRecordSchema, readSettlementRecord } from './record.js';
import { RepaymentSchema, repaymentView } from '../repayments/read.js';

const PartialPayment = Type.Object(
  {
    kind: Type.Literal('partial'),
    repayment: RepaymentSchema,
    remainingAmount: ExactAmountSchema,
    accountingRevision: Type.String({ pattern: '^(?:0|[1-9][0-9]*)$' }),
  },
  { additionalProperties: false },
);

const Create = Type.Object(
  {
    id: Uuid,
    repaymentId: Uuid,
    arrangementKey: Type.String({ minLength: 1 }),
    accountingRevision: Type.String({ pattern: '^(?:0|[1-9][0-9]*)$' }),
    debtorMemberId: Uuid,
    creditorMemberId: Uuid,
    currencyCode: Type.String({ pattern: '^[A-Z]{3}$' }),
    expectedAmount: ExactAmountSchema,
    paidAmount: Type.String({ minLength: 1, maxLength: 25 }),
    paidOn: Type.String({ format: 'date' }),
  },
  { additionalProperties: false },
);
const idConflict = () =>
  new HttpError(409, 'ID_CONFLICT', '這次建立的識別碼已被使用，請重新確認。');
const arrangementConflict = () =>
  new HttpError(409, 'ARRANGEMENT_NOT_FOUND', '付款安排已更新，請重新整理。');

export function registerSettlementCreateRoute({
  app,
  db,
  auth,
  config,
  hooks,
}: SplittingModuleDependencies) {
  const api = app.withTypeProvider<TypeBoxTypeProvider>();
  api.post(
    '/api/trips/:tripId/settlements',
    {
      schema: {
        params: Type.Object({ tripId: Uuid }, { additionalProperties: false }),
        body: Create,
        response: {
          201: Type.Union([SettlementRecordSchema, PartialPayment]),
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
      const tripId = request.params.tripId;
      const input = request.body;
      const result = await db.transaction(
        async (tx) => {
          const { ownerId } = await requireReadableTrip(tx, user.id, tripId);
          const context = { ownerId, tripId, commandId: input.id };
          await hooks?.beforeTripLock?.(context);
          await tx.select({ id: trips.id }).from(trips).where(eq(trips.id, tripId)).for('update');
          // Share revocation and identity changes also lock this trip.
          const trip = await requireReadableTrip(tx, user.id, tripId);
          await hooks?.afterTripLock?.(context);
          if (trip.share && trip.share.linkedMemberId !== input.debtorMemberId)
            throw new HttpError(403, 'SETTLEMENT_PAYER_REQUIRED', '只能記錄自己的付款。');
          const ids = [...new Set([input.debtorMemberId, input.creditorMemberId])];
          const members = await tx
            .select()
            .from(tripMembers)
            .where(
              and(
                eq(tripMembers.ownerId, ownerId),
                eq(tripMembers.tripId, tripId),
                inArray(tripMembers.id, ids),
              ),
            );
          if (members.length !== ids.length) throw notFound();
          if (ids.length !== 2 || members.some((member) => !member.isActive))
            throw invalid('請選擇兩位不同且啟用的成員。');
          const [existingSettlement] = await tx
            .select({ id: settlements.id })
            .from(settlements)
            .where(eq(settlements.id, input.id));
          const [existingRepayment] = await tx
            .select({ id: repayments.id })
            .from(repayments)
            .where(eq(repayments.id, input.repaymentId));
          if (existingSettlement || existingRepayment) throw idConflict();
          if (input.accountingRevision !== trip.accountingRevision.toString())
            throw new HttpError(
              409,
              'ACCOUNTING_REVISION_CONFLICT',
              '帳目已更新，請重新整理付款安排。',
            );
          const { calculated } = await readSplittingCalculation(tx, ownerId, tripId);
          const arrangement = settlementArrangements(
            config.secret,
            ownerId,
            tripId,
            trip,
            calculated,
          ).find((edge) => edge.key === input.arrangementKey);
          if (
            !arrangement ||
            arrangement.debtorMemberId !== input.debtorMemberId ||
            arrangement.creditorMemberId !== input.creditorMemberId ||
            arrangement.currencyCode !== input.currencyCode ||
            arrangement.amount.numerator !== input.expectedAmount.numerator ||
            arrangement.amount.denominator !== input.expectedAmount.denominator ||
            arrangement.amount.minorUnit !== input.expectedAmount.minorUnit
          )
            throw arrangementConflict();
          const [currency] = await tx
            .select()
            .from(currencies)
            .where(and(eq(currencies.code, input.currencyCode), eq(currencies.isSelectable, true)))
            .for('share');
          if (!currency) throw invalid('請選擇可用幣別。', 'currencyCode');
          let amountMinor: bigint;
          try {
            amountMinor = parseMoney(input.paidAmount, currency.minorUnit, input.currencyCode);
          } catch (error) {
            if (error instanceof RangeError)
              throw invalid('請輸入符合幣別位數與範圍的正數金額。', 'paidAmount');
            throw error;
          }
          const obligation = arrangement.amount;
          const payment = classifyArrangementPayment(obligation, amountMinor, currency.minorUnit);
          if (payment.partial) {
            const [record] = await tx
              .insert(repayments)
              .values({
                id: input.repaymentId,
                ownerId,
                tripId,
                payerMemberId: input.debtorMemberId,
                payeeMemberId: input.creditorMemberId,
                amountMinor,
                currencyCode: input.currencyCode,
                minorUnit: currency.minorUnit,
                paidOn: input.paidOn,
                kind: 'independent',
                settlementId: null,
              })
              .onConflictDoNothing()
              .returning();
            if (!record) throw idConflict();
            await hooks?.afterRepaymentInsert?.(context);
            await advanceAccountingRevision(tx, ownerId, tripId);

            return {
              kind: 'partial' as const,
              repayment: repaymentView(record),
              remainingAmount: payment.remainingAmount,
              accountingRevision: (trip.accountingRevision + 1n).toString(),
            };
          }
          const minorUnit = Math.max(obligation.minorUnit, currency.minorUnit);
          const difference = rational(
            BigInt(obligation.numerator) * 10n ** BigInt(minorUnit - obligation.minorUnit) -
              amountMinor *
                10n ** BigInt(minorUnit - currency.minorUnit) *
                BigInt(obligation.denominator),
            BigInt(obligation.denominator),
          );
          const [saved] = await tx
            .insert(settlements)
            .values({
              id: input.id,
              ownerId,
              tripId,
              debtorMemberId: input.debtorMemberId,
              creditorMemberId: input.creditorMemberId,
              currencyCode: input.currencyCode,
              obligationNumerator: obligation.numerator,
              obligationDenominator: obligation.denominator,
              obligationMinorUnit: obligation.minorUnit,
              arrangementKey: input.arrangementKey,
              sourceRevision: trip.accountingRevision,
              simplifyDebts: trip.simplifyDebts,
            })
            .onConflictDoNothing()
            .returning({ id: settlements.id });
          if (!saved) throw idConflict();
          await hooks?.afterSettlementInsert?.(context);
          const [savedPayment] = await tx
            .insert(repayments)
            .values({
              id: input.repaymentId,
              ownerId,
              tripId,
              payerMemberId: input.debtorMemberId,
              payeeMemberId: input.creditorMemberId,
              amountMinor,
              currencyCode: input.currencyCode,
              minorUnit: currency.minorUnit,
              paidOn: input.paidOn,
              kind: 'settlement',
              settlementId: input.id,
            })
            .onConflictDoNothing()
            .returning({ id: repayments.id });
          if (!savedPayment) throw idConflict();
          await hooks?.afterRepaymentInsert?.(context);
          const adjustment = {
            settlementId: input.id,
            ownerId,
            tripId,
            currencyCode: input.currencyCode,
            minorUnit,
            denominator: difference.denominator.toString(),
          };
          await tx.insert(settlementAdjustments).values({
            ...adjustment,
            memberId: input.debtorMemberId,
            numerator: difference.numerator.toString(),
          });
          await hooks?.afterFirstAdjustmentInsert?.(context);
          await tx.insert(settlementAdjustments).values({
            ...adjustment,
            memberId: input.creditorMemberId,
            numerator: (-difference.numerator).toString(),
          });
          await advanceAccountingRevision(tx, ownerId, tripId);

          return readSettlementRecord(tx, ownerId, tripId, input.id);
        },
        { isolationLevel: 'read committed' },
      );

      return reply.code(201).send(result);
    },
  );
}
