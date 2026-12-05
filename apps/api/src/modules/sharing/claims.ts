import { and, asc, eq } from 'drizzle-orm';
import { Type } from '@sinclair/typebox';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import type { Database } from '../../db/index.js';
import {
  sharedOperationReceipts,
  tripMemberClaims,
  tripMembers,
  tripInvitations,
  trips,
  tripShares,
} from '../../db/schema.js';
import { HttpError, notFound, Uuid } from '../../http.js';
import { requireUser, type Auth } from '../auth/index.js';
import { requireReadableTrip } from '../splitting/trip-scope.js';
import { digest, operationResult, ownedSharingCommand, replayOperation } from './operations.js';

import { claimableMembers, linkGoogleCompanion, verifiedGoogleIdentity } from './companion-link.js';

const TripParams = Type.Object({ tripId: Uuid });
const ClaimParams = Type.Object({ tripId: Uuid, claimId: Uuid });
const Strict = { additionalProperties: false };
const conflict = () => new HttpError(409, 'CLAIM_UNAVAILABLE', '目前無法完成這份認領。');

function claimView(claim: typeof tripMemberClaims.$inferSelect, claimantAccountId: string) {
  return {
    id: claim.id,
    tripId: claim.tripId,
    shareId: claim.shareId,
    claimantAccountId,
    memberId: claim.memberId,
    ...(claim.requestedNickname === null ? {} : { nickname: claim.requestedNickname }),
    state: claim.state,
    createdAt: claim.requestedAt.toISOString(),
    decidedAt: claim.decidedAt?.toISOString() ?? null,
  };
}

export function registerClaimRoutes(app: FastifyInstance, db: Database, auth: Auth) {
  const routes = app.withTypeProvider<TypeBoxTypeProvider>();

  routes.get(
    '/api/trips/:tripId/claimable-members',
    { schema: { params: TripParams } },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      reply.header('Cache-Control', 'private, no-store');

      return db.transaction(
        async (tx) => {
          const trip = await requireReadableTrip(tx, actor.id, request.params.tripId);

          return {
            items: await claimableMembers(tx, trip.id, trip.ownerId).orderBy(
              asc(tripMembers.nameKey),
              asc(tripMembers.id),
            ),
          };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  routes.post(
    '/api/trips/:tripId/companion-link',
    {
      schema: {
        params: TripParams,
        body: Type.Object({ operationId: Uuid, memberId: Type.Optional(Uuid) }, Strict),
      },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      const tripId = request.params.tripId.toLowerCase();
      const { operationId } = request.body;
      const memberId = request.body.memberId?.toLowerCase();
      const fingerprint = digest(JSON.stringify(['link_companion', tripId, memberId ?? null]));
      reply.header('Cache-Control', 'private, no-store');

      return db.transaction(async (tx) => {
        await tx.select({ id: trips.id }).from(trips).where(eq(trips.id, tripId)).for('update');
        const replay = await replayOperation(tx, actor.id, operationId, fingerprint);
        if (replay) return replay;
        const trip = await requireReadableTrip(tx, actor.id, tripId);
        if (!trip.share) throw notFound();
        const identity = await verifiedGoogleIdentity(tx, actor.id);
        const [invitation] = await tx
          .select({
            acceptedAt: tripInvitations.acceptedAt,
            invitedEmailKey: tripInvitations.invitedEmailKey,
          })
          .from(tripInvitations)
          .innerJoin(tripShares, eq(tripShares.invitationId, tripInvitations.id))
          .where(eq(tripShares.id, trip.share.id));
        if (!invitation?.acceptedAt || invitation.invitedEmailKey !== identity.email)
          throw notFound();
        if (trip.share.linkedMemberId) throw conflict();
        const [candidate] = await claimableMembers(tx, tripId, trip.ownerId, memberId).limit(1);
        if (Boolean(candidate) !== Boolean(memberId)) throw conflict();

        const linkedMemberId = await linkGoogleCompanion(
          tx,
          {
            tripId,
            ownerId: trip.ownerId,
            shareId: trip.share.id,
          },
          identity,
          memberId,
        );
        await tx
          .update(tripMemberClaims)
          .set({ state: 'cancelled', decidedAt: new Date() })
          .where(
            and(eq(tripMemberClaims.shareId, trip.share.id), eq(tripMemberClaims.state, 'pending')),
          );
        const [receipt] = await tx
          .insert(sharedOperationReceipts)
          .values({
            actorAccountId: actor.id,
            operationId,
            tripId,
            kind: 'link_companion',
            requestFingerprint: fingerprint,
            resultId: linkedMemberId,
          })
          .returning();

        return operationResult(receipt!);
      });
    },
  );

  routes.get(
    '/api/trips/:tripId/claims',
    { schema: { params: TripParams } },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      reply.header('Cache-Control', 'private, no-store');

      return db.transaction(
        async (tx) => {
          const trip = await requireReadableTrip(tx, actor.id, request.params.tripId);
          const rows = await tx
            .select({ claim: tripMemberClaims, accountId: tripShares.accountId })
            .from(tripMemberClaims)
            .innerJoin(tripShares, eq(tripShares.id, tripMemberClaims.shareId))
            .where(
              and(
                eq(tripMemberClaims.tripId, trip.id),
                eq(tripMemberClaims.ownerId, trip.ownerId),
                trip.share ? eq(tripMemberClaims.shareId, trip.share.id) : undefined,
              ),
            )
            .orderBy(asc(tripMemberClaims.requestedAt), asc(tripMemberClaims.id));

          return { items: rows.map(({ claim, accountId }) => claimView(claim, accountId)) };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  routes.post(
    '/api/trips/:tripId/claims',
    {
      schema: {
        params: TripParams,
        body: Type.Object({ id: Uuid, operationId: Uuid, memberId: Uuid }, Strict),
      },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      const tripId = request.params.tripId.toLowerCase();
      const id = request.body.id.toLowerCase();
      const memberId = request.body.memberId.toLowerCase();
      const { operationId } = request.body;
      const fingerprint = digest(JSON.stringify(['create_claim', tripId, id, memberId]));
      reply.header('Cache-Control', 'private, no-store');

      const outcome = await db.transaction(async (tx) => {
        await tx.select({ id: trips.id }).from(trips).where(eq(trips.id, tripId)).for('update');
        const replay = await replayOperation(tx, actor.id, operationId, fingerprint);
        if (replay) return { status: 200, payload: replay } as const;
        const trip = await requireReadableTrip(tx, actor.id, tripId);
        if (!trip.share) throw notFound();
        {
          const [target] = await tx
            .select({ id: tripMembers.id })
            .from(tripMembers)
            .where(
              and(
                eq(tripMembers.ownerId, trip.ownerId),
                eq(tripMembers.tripId, tripId),
                eq(tripMembers.id, memberId),
              ),
            );
          if (!target) throw notFound();
          if (!(await claimableMembers(tx, tripId, trip.ownerId, memberId))[0]) throw conflict();
        }
        if (trip.share.linkedMemberId) throw conflict();

        const [claim] = await tx
          .insert(tripMemberClaims)
          .values({
            id,
            tripId,
            ownerId: trip.ownerId,
            shareId: trip.share.id,
            memberId,
          })
          .onConflictDoNothing()
          .returning();
        if (!claim) throw conflict();
        await tx.insert(sharedOperationReceipts).values({
          actorAccountId: actor.id,
          operationId,
          tripId,
          kind: 'create_claim',
          requestFingerprint: fingerprint,
          resultId: claim.id,
        });

        return { status: 201, payload: claimView(claim, actor.id) } as const;
      });

      return reply.code(outcome.status).send(outcome.payload);
    },
  );

  for (const action of ['approve', 'reject'] as const) {
    routes.post(
      `/api/trips/:tripId/claims/:claimId/${action}`,
      {
        schema: { params: ClaimParams, body: Type.Object({ operationId: Uuid }, Strict) },
      },
      async (request, reply) => {
        const actor = await requireUser(auth, request, reply);
        const tripId = request.params.tripId.toLowerCase();
        const claimId = request.params.claimId.toLowerCase();
        const { operationId } = request.body;
        const kind = action === 'approve' ? 'approve_claim' : 'reject_claim';
        const fingerprint = digest(JSON.stringify([kind, tripId, claimId]));
        reply.header('Cache-Control', 'private, no-store');

        const outcome = await ownedSharingCommand(
          db,
          tripId,
          actor.id,
          operationId,
          fingerprint,
          async (tx) => {
            const [row] = await tx
              .select({ claim: tripMemberClaims, share: tripShares })
              .from(tripMemberClaims)
              .innerJoin(tripShares, eq(tripShares.id, tripMemberClaims.shareId))
              .where(
                and(
                  eq(tripMemberClaims.id, claimId),
                  eq(tripMemberClaims.tripId, tripId),
                  eq(tripMemberClaims.ownerId, actor.id),
                ),
              );
            if (!row) throw notFound();
            if (row.claim.state !== 'pending' || row.share.endedAt) throw conflict();
            if (action === 'approve') {
              if (row.share.linkedMemberId) throw conflict();
              const linkedMemberId = row.claim.memberId;
              if (
                !linkedMemberId ||
                !(await claimableMembers(tx, tripId, actor.id, linkedMemberId))[0]
              )
                throw conflict();
              await tx
                .update(tripShares)
                .set({ linkedMemberId })
                .where(eq(tripShares.id, row.share.id));
            }

            await tx
              .update(tripMemberClaims)
              .set({
                state: action === 'approve' ? 'approved' : 'rejected',
                decidedAt: new Date(),
              })
              .where(eq(tripMemberClaims.id, claimId));
            const [receipt] = await tx
              .insert(sharedOperationReceipts)
              .values({
                actorAccountId: actor.id,
                operationId,
                tripId,
                kind,
                requestFingerprint: fingerprint,
                resultId: claimId,
              })
              .returning();

            return { status: 200, payload: operationResult(receipt!) } as const;
          },
        );

        return reply.code(outcome.status).send(outcome.payload);
      },
    );
  }
}
