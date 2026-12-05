import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { Type } from '@sinclair/typebox';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import type { Database } from '../../db/index.js';
import {
  sharedOperationReceipts,
  tripInvitations,
  tripMemberClaims,
  tripShares,
  trips,
  user,
} from '../../db/schema.js';
import { notFound, Uuid } from '../../http.js';
import { requireUser, type Auth } from '../auth/index.js';
import { requireOwnedTrip, requireReadableTrip } from '../splitting/trip-scope.js';
import {
  digest,
  ownedSharingCommand,
  replayOperation,
  type SharingTransaction,
} from './operations.js';

async function endShare(
  tx: SharingTransaction,
  scope: { id: string; tripId: string; ownerId: string },
  command: { actorId: string; operationId: string; fingerprint: Buffer },
) {
  const now = new Date();
  const [ended] = await tx
    .update(tripShares)
    .set({
      endedAt: now,
      formerLinkedMemberId: sql`${tripShares.linkedMemberId}`,
      linkedMemberId: null,
    })
    .where(
      and(
        eq(tripShares.id, scope.id),
        eq(tripShares.tripId, scope.tripId),
        eq(tripShares.ownerId, scope.ownerId),
        isNull(tripShares.endedAt),
      ),
    )
    .returning({ id: tripShares.id });
  if (!ended) throw notFound();

  await tx
    .update(tripMemberClaims)
    .set({ state: 'cancelled', decidedAt: now })
    .where(
      and(
        eq(tripMemberClaims.shareId, ended.id),
        eq(tripMemberClaims.tripId, scope.tripId),
        eq(tripMemberClaims.ownerId, scope.ownerId),
        eq(tripMemberClaims.state, 'pending'),
      ),
    );

  await tx.insert(sharedOperationReceipts).values({
    actorAccountId: command.actorId,
    operationId: command.operationId,
    tripId: scope.tripId,
    kind: 'end_share',
    requestFingerprint: command.fingerprint,
    resultId: ended.id,
  });
}

export function registerShareRoutes(app: FastifyInstance, db: Database, auth: Auth) {
  const routes = app.withTypeProvider<TypeBoxTypeProvider>();
  routes.get(
    '/api/trips/:tripId/shares',
    { schema: { params: Type.Object({ tripId: Uuid }) } },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      reply.header('Cache-Control', 'private, no-store');

      return db.transaction(
        async (tx) => {
          const trip = await requireOwnedTrip(tx, actor.id, request.params.tripId);
          const items = await tx
            .select({
              id: tripShares.id,
              tripId: tripShares.tripId,
              accountId: tripShares.accountId,
              accountName: user.name,
              invitedEmail: tripInvitations.invitedEmail,
              linkedMemberId: tripShares.linkedMemberId,
              joinedAt: tripShares.joinedAt,
            })
            .from(tripShares)
            .innerJoin(user, eq(user.id, tripShares.accountId))
            .innerJoin(tripInvitations, eq(tripInvitations.id, tripShares.invitationId))
            .where(
              and(
                eq(tripShares.tripId, trip.id),
                eq(tripShares.ownerId, actor.id),
                isNull(tripShares.endedAt),
              ),
            )
            .orderBy(asc(tripShares.joinedAt), asc(tripShares.id));

          return {
            items: items.map((item) => ({ ...item, joinedAt: item.joinedAt.toISOString() })),
          };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  routes.delete(
    '/api/trips/:tripId/shares/:shareId',
    {
      schema: {
        params: Type.Object({ tripId: Uuid, shareId: Uuid }),
        headers: Type.Object({ 'x-operation-id': Uuid }),
      },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      const tripId = request.params.tripId.toLowerCase();
      const shareId = request.params.shareId.toLowerCase();
      const operationId = request.headers['x-operation-id'];
      const fingerprint = digest(JSON.stringify(['remove_share', tripId, shareId]));
      reply.header('Cache-Control', 'private, no-store');
      const outcome = await ownedSharingCommand(
        db,
        tripId,
        actor.id,
        operationId,
        fingerprint,
        async (tx) => {
          await endShare(
            tx,
            { id: shareId, tripId, ownerId: actor.id },
            { actorId: actor.id, operationId, fingerprint },
          );

          return { status: 204, payload: undefined } as const;
        },
      );

      return reply.code(outcome.status).send(outcome.payload);
    },
  );
  routes.post(
    '/api/trips/:tripId/leave',
    {
      schema: {
        params: Type.Object({ tripId: Uuid }),
        body: Type.Object({ operationId: Uuid }, { additionalProperties: false }),
      },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      const tripId = request.params.tripId.toLowerCase();
      const { operationId } = request.body;
      const fingerprint = digest(JSON.stringify(['leave_share', tripId]));
      reply.header('Cache-Control', 'private, no-store');
      const replay = await db.transaction(async (tx) => {
        await tx.select({ id: trips.id }).from(trips).where(eq(trips.id, tripId)).for('update');
        const prior = await replayOperation(tx, actor.id, operationId, fingerprint);
        if (prior) return prior;
        const trip = await requireReadableTrip(tx, actor.id, tripId);
        if (!trip.share) throw notFound();
        await endShare(
          tx,
          { id: trip.share.id, tripId, ownerId: trip.ownerId },
          { actorId: actor.id, operationId, fingerprint },
        );
      });
      if (replay) return reply.code(200).send(replay);

      return reply.code(204).send();
    },
  );
}
