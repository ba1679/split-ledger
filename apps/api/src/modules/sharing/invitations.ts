import { randomUUID } from 'node:crypto';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { Type } from '@sinclair/typebox';
import type { TypeBoxTypeProvider } from '@fastify/type-provider-typebox';
import type { FastifyInstance } from 'fastify';
import type { Database } from '../../db/index.js';
import { sharedOperationReceipts, tripInvitations, trips, tripShares } from '../../db/schema.js';
import { HttpError, notFound, Uuid } from '../../http.js';
import { requireUser, type Auth } from '../auth/index.js';
import { requireOwnedTrip } from '../splitting/trip-scope.js';
import {
  claimableMembers,
  linkGoogleCompanion,
  returningCompanion,
  verifiedGoogleIdentity,
} from './companion-link.js';
import {
  digest,
  operationResult,
  ownedSharingCommand,
  readReceipt,
  replayOperation,
  type SharingTransaction,
} from './operations.js';

const TripParams = Type.Object({ tripId: Uuid });
const InviteParams = Type.Object({ tripId: Uuid, invitationId: Uuid });
const Token = Type.String({ minLength: 32 });
const Strict = { additionalProperties: false };
const emailKey = (email: string) => email.trim().toLowerCase();
const unavailable = () => new HttpError(409, 'INVITATION_UNAVAILABLE', '這份邀請目前無法使用。');

function summarize(invitation: typeof tripInvitations.$inferSelect) {
  return {
    id: invitation.id,
    tripId: invitation.tripId,
    invitedEmail: invitation.invitedEmail,
    state: invitation.revokedAt ? 'revoked' : invitation.acceptedAt ? 'accepted' : 'pending',
    createdAt: invitation.createdAt.toISOString(),
    acceptedAt: invitation.acceptedAt?.toISOString() ?? null,
    revokedAt: invitation.revokedAt?.toISOString() ?? null,
  };
}

function findInvitation(db: Pick<Database, 'select'>, tokenDigest: Buffer) {
  return db.select().from(tripInvitations).where(eq(tripInvitations.tokenDigest, tokenDigest));
}

function findShare(db: Pick<Database, 'select'>, invitationId: string) {
  return db.select().from(tripShares).where(eq(tripShares.invitationId, invitationId));
}

async function invitationForActor(tx: SharingTransaction, tokenDigest: Buffer, actorId: string) {
  const identity = await verifiedGoogleIdentity(tx, actorId);
  const [invitation] = await findInvitation(tx, tokenDigest);
  if (!invitation) throw notFound();
  const [share] = invitation.acceptedAt ? await findShare(tx, invitation.id) : [];
  if (
    invitation.invitedEmailKey !== identity.email ||
    (invitation.acceptedAt && share?.accountId !== actorId)
  )
    throw notFound();

  return { invitation, share, identity };
}

export function registerInvitationRoutes(app: FastifyInstance, db: Database, auth: Auth) {
  const routes = app.withTypeProvider<TypeBoxTypeProvider>();

  routes.get(
    '/api/trips/:tripId/invitations',
    { schema: { params: TripParams } },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      reply.header('Cache-Control', 'private, no-store');

      return db.transaction(
        async (tx) => {
          const trip = await requireOwnedTrip(tx, actor.id, request.params.tripId);
          const items = await tx
            .select()
            .from(tripInvitations)
            .where(and(eq(tripInvitations.tripId, trip.id), eq(tripInvitations.ownerId, actor.id)))
            .orderBy(asc(tripInvitations.createdAt), asc(tripInvitations.id));

          return { items: items.map(summarize) };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  routes.post(
    '/api/trips/:tripId/invitations',
    {
      schema: {
        params: TripParams,
        body: Type.Object(
          {
            id: Uuid,
            operationId: Uuid,
            token: Token,
            invitedEmail: Type.String({ format: 'email' }),
          },
          Strict,
        ),
      },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      const tripId = request.params.tripId.toLowerCase();
      const { id, token, operationId, invitedEmail } = request.body;
      const tokenDigest = digest(token);
      const key = emailKey(invitedEmail);
      const fingerprint = digest(
        JSON.stringify([
          'create_invitation',
          tripId,
          id.toLowerCase(),
          key,
          tokenDigest.toString('hex'),
        ]),
      );
      reply.header('Cache-Control', 'private, no-store');

      const outcome = await ownedSharingCommand(
        db,
        tripId,
        actor.id,
        operationId,
        fingerprint,
        async (tx) => {
          const [saved] = await tx
            .insert(tripInvitations)
            .values({
              id,
              ownerId: actor.id,
              tripId,
              tokenDigest,
              invitedEmail,
              invitedEmailKey: key,
            })
            .onConflictDoNothing()
            .returning();
          if (!saved) throw new HttpError(409, 'INVITATION_CONFLICT', '無法建立這份邀請。');
          await tx.insert(sharedOperationReceipts).values({
            actorAccountId: actor.id,
            operationId,
            tripId,
            kind: 'create_invitation',
            requestFingerprint: fingerprint,
            resultId: saved.id,
          });

          return { status: 201, payload: summarize(saved) } as const;
        },
      );

      return reply.code(outcome.status).send(outcome.payload);
    },
  );

  routes.delete(
    '/api/trips/:tripId/invitations/:invitationId',
    {
      schema: { params: InviteParams, headers: Type.Object({ 'x-operation-id': Uuid }) },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      const tripId = request.params.tripId.toLowerCase();
      const invitationId = request.params.invitationId.toLowerCase();
      const operationId = request.headers['x-operation-id'];
      const fingerprint = digest(JSON.stringify(['revoke_invitation', tripId, invitationId]));
      reply.header('Cache-Control', 'private, no-store');

      const outcome = await ownedSharingCommand(
        db,
        tripId,
        actor.id,
        operationId,
        fingerprint,
        async (tx) => {
          const [invitation] = await tx
            .select()
            .from(tripInvitations)
            .where(
              and(
                eq(tripInvitations.id, invitationId),
                eq(tripInvitations.tripId, tripId),
                eq(tripInvitations.ownerId, actor.id),
              ),
            );
          if (!invitation) throw notFound();
          if (invitation.acceptedAt || invitation.revokedAt) throw unavailable();
          await tx
            .update(tripInvitations)
            .set({ revokedAt: new Date() })
            .where(eq(tripInvitations.id, invitationId));
          await tx.insert(sharedOperationReceipts).values({
            actorAccountId: actor.id,
            operationId,
            tripId,
            kind: 'revoke_invitation',
            requestFingerprint: fingerprint,
            resultId: invitationId,
          });

          return { status: 204, payload: undefined } as const;
        },
      );

      return reply.code(outcome.status).send(outcome.payload);
    },
  );

  routes.post(
    '/api/invitations/preview',
    { schema: { body: Type.Object({ token: Token }, Strict) } },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      reply.header('Cache-Control', 'no-store');

      return db.transaction(
        async (tx) => {
          const { invitation, share } = await invitationForActor(
            tx,
            digest(request.body.token),
            actor.id,
          );
          const [trip] = await tx.select().from(trips).where(eq(trips.id, invitation.tripId));
          if (!trip) throw notFound();
          if (trip.deletedAt || invitation.revokedAt || share?.endedAt) throw unavailable();

          return {
            tripId: trip.id,
            tripName: trip.name,
            state: invitation.acceptedAt ? 'accepted' : 'pending',
          };
        },
        { isolationLevel: 'repeatable read', accessMode: 'read only' },
      );
    },
  );

  routes.post(
    '/api/invitations/accept',
    {
      schema: { body: Type.Object({ token: Token, operationId: Uuid }, Strict) },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      const { token, operationId } = request.body;
      const tokenDigest = digest(token);
      const fingerprint = digest(
        JSON.stringify(['accept_invitation', tokenDigest.toString('hex')]),
      );
      reply.header('Cache-Control', 'no-store');

      const outcome = await db.transaction(async (tx) => {
        const [initial] = await findInvitation(tx, tokenDigest);
        const [trip] = initial
          ? await tx.select().from(trips).where(eq(trips.id, initial.tripId)).for('update')
          : [];
        const replay = await replayOperation(tx, actor.id, operationId, fingerprint);
        if (replay) return { status: 200, payload: replay } as const;
        if (!trip) throw notFound();

        const { invitation, identity } = await invitationForActor(tx, tokenDigest, actor.id);
        if (invitation.tripId !== trip.id) throw notFound();
        if (
          trip.deletedAt ||
          invitation.revokedAt ||
          invitation.acceptedAt ||
          trip.ownerId === actor.id
        )
          throw unavailable();

        const [share] = await tx
          .insert(tripShares)
          .values({
            id: randomUUID(),
            ownerId: trip.ownerId,
            tripId: trip.id,
            invitationId: invitation.id,
            accountId: actor.id,
          })
          .onConflictDoNothing()
          .returning();
        if (!share) throw unavailable();
        const [returning] = await returningCompanion(tx, trip.id, trip.ownerId, actor.id);
        const hasCandidate =
          !returning && (await claimableMembers(tx, trip.id, trip.ownerId).limit(1)).length > 0;
        const linkedMemberId = hasCandidate
          ? null
          : await linkGoogleCompanion(
              tx,
              { tripId: trip.id, ownerId: trip.ownerId, shareId: share.id },
              identity,
              returning?.id,
            );
        await tx
          .update(tripInvitations)
          .set({ acceptedAt: share.joinedAt })
          .where(and(eq(tripInvitations.id, invitation.id), isNull(tripInvitations.acceptedAt)));
        await tx.insert(sharedOperationReceipts).values({
          actorAccountId: actor.id,
          operationId,
          tripId: trip.id,
          kind: 'accept_invitation',
          requestFingerprint: fingerprint,
          resultId: share.id,
        });

        return {
          status: 201,
          payload: {
            id: share.id,
            tripId: trip.id,
            accountId: actor.id,
            accountName: actor.name,
            invitedEmail: invitation.invitedEmail,
            linkedMemberId,
            joinedAt: share.joinedAt.toISOString(),
          },
        } as const;
      });

      return reply.code(outcome.status).send(outcome.payload);
    },
  );

  routes.get(
    '/api/sharing-operations/:operationId',
    {
      schema: { params: Type.Object({ operationId: Uuid }) },
    },
    async (request, reply) => {
      const actor = await requireUser(auth, request, reply);
      reply.header('Cache-Control', 'private, no-store');
      const [receipt] = await readReceipt(db, actor.id, request.params.operationId);
      if (!receipt) throw new HttpError(404, 'OPERATION_NOT_FOUND', '找不到可查證的操作結果。');

      return operationResult(receipt);
    },
  );
}
