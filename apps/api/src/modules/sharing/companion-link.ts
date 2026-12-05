import { randomUUID } from 'node:crypto';
import { and, eq, isNull, notExists } from 'drizzle-orm';
import type { Database } from '../../db/index.js';
import { account, tripMembers, tripShares, user } from '../../db/schema.js';
import { notFound } from '../../http.js';
import { emailHint } from '../members/email-hint.js';
import { advanceAccountingRevision } from '../splitting/trip-scope.js';
import type { SharingTransaction } from './operations.js';

export async function verifiedGoogleIdentity(db: Pick<Database, 'select'>, actorId: string) {
  const [identity] = await db
    .select({ email: user.email, name: user.name })
    .from(user)
    .innerJoin(account, and(eq(account.userId, user.id), eq(account.providerId, 'google')))
    .where(and(eq(user.id, actorId), eq(user.emailVerified, true)))
    .limit(1);
  if (!identity) throw notFound();

  return { name: identity.name.trim(), email: identity.email.trim().toLowerCase() };
}

export function claimableMembers(
  db: Pick<Database, 'select'>,
  tripId: string,
  ownerId: string,
  memberId?: string,
) {
  const linked = db
    .select({ id: tripShares.id })
    .from(tripShares)
    .where(
      and(
        eq(tripShares.tripId, tripId),
        eq(tripShares.ownerId, ownerId),
        eq(tripShares.linkedMemberId, tripMembers.id),
        isNull(tripShares.endedAt),
      ),
    );

  return db
    .select({ id: tripMembers.id, name: tripMembers.name })
    .from(tripMembers)
    .where(
      and(
        eq(tripMembers.tripId, tripId),
        eq(tripMembers.ownerId, ownerId),
        eq(tripMembers.role, 'companion'),
        eq(tripMembers.autoCreated, false),
        eq(tripMembers.isActive, true),
        notExists(linked),
        memberId === undefined ? undefined : eq(tripMembers.id, memberId),
      ),
    );
}

export async function linkGoogleCompanion(
  tx: SharingTransaction,
  scope: { tripId: string; ownerId: string; shareId: string },
  identity: Awaited<ReturnType<typeof verifiedGoogleIdentity>>,
  existingMemberId?: string,
) {
  const memberId = existingMemberId ?? randomUUID();
  const name = identity.name || emailHint(identity.email);
  const values = { name, googleEmailHint: emailHint(identity.email) };
  if (existingMemberId) {
    await tx
      .update(tripMembers)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(tripMembers.id, memberId), eq(tripMembers.tripId, scope.tripId)));
  } else {
    await tx.insert(tripMembers).values({
      ...values,
      id: memberId,
      tripId: scope.tripId,
      ownerId: scope.ownerId,
      role: 'companion',
      autoCreated: true,
    });
  }

  await tx
    .update(tripShares)
    .set({ linkedMemberId: memberId })
    .where(eq(tripShares.id, scope.shareId));
  await advanceAccountingRevision(tx, scope.ownerId, scope.tripId);

  return memberId;
}
