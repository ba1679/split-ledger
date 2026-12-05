import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  customType,
  integer,
  pgEnum,
  primaryKey,
  date,
  numeric,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { user } from './auth-schema.js';

export { user, session, account, verification } from './auth-schema.js';

export const currencies = pgTable('currencies', {
  code: char('code', { length: 3 }).primaryKey(),
  name: text('name').notNull(),
  minorUnit: smallint('minor_unit').notNull(),
  snapshotDate: date('snapshot_date', { mode: 'string' }).notNull(),
  isSelectable: boolean('is_selectable').notNull(),
});

export const trips = pgTable('trips', {
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => user.id),
  name: text('name').notNull(),
  startDate: date('start_date'),
  endDate: date('end_date'),
  simplifyDebts: boolean('simplify_debts').notNull().default(false),
  accountingRevision: bigint('accounting_revision', { mode: 'bigint' }).notNull().default(0n),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  lifecycleRevision: bigint('lifecycle_revision', { mode: 'bigint' }).notNull().default(0n),
  thumbnailRevision: bigint('thumbnail_revision', { mode: 'bigint' }).notNull().default(0n),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tripMembers = pgTable('trip_members', {
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  tripId: uuid('trip_id').notNull(),
  role: text('role', { enum: ['owner', 'companion'] }).notNull(),
  name: text('name').notNull(),
  googleEmailHint: text('google_email_hint'),
  autoCreated: boolean('auto_created').notNull().default(false),
  nameKey: text('name_key')
    .notNull()
    .generatedAlwaysAs(
      sql`translate(name,'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')`,
    ),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const categories = pgTable('categories', {
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => user.id),
  name: text('name').notNull(),
  nameKey: text('name_key')
    .notNull()
    .generatedAlwaysAs(
      sql`translate(name,'ABCDEFGHIJKLMNOPQRSTUVWXYZ','abcdefghijklmnopqrstuvwxyz')`,
    ),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const expenses = pgTable('expenses', {
  payerMemberId: uuid('payer_member_id').notNull(),
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  tripId: uuid('trip_id').notNull(),
  creatorAccountId: text('creator_account_id')
    .notNull()
    .references(() => user.id),
  revision: bigint('revision', { mode: 'bigint' }).notNull().default(0n),
  categoryId: uuid('category_id'),
  item: text('item').notNull(),
  amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
  currencyCode: char('currency_code', { length: 3 }).notNull(),
  minorUnit: smallint('minor_unit').notNull(),
  spentOn: date('spent_on').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const expenseShares = pgTable('expense_shares', {
  ownerId: text('owner_id').notNull(),
  tripId: uuid('trip_id').notNull(),
  expenseId: uuid('expense_id').notNull(),
  memberId: uuid('member_id').notNull(),
});

export const settlements = pgTable('settlements', {
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  tripId: uuid('trip_id').notNull(),
  debtorMemberId: uuid('debtor_member_id').notNull(),
  creditorMemberId: uuid('creditor_member_id').notNull(),
  currencyCode: char('currency_code', { length: 3 }).notNull(),
  obligationNumerator: numeric('obligation_numerator').notNull(),
  obligationDenominator: numeric('obligation_denominator').notNull(),
  obligationMinorUnit: smallint('obligation_minor_unit').notNull(),
  arrangementKey: text('arrangement_key').notNull(),
  sourceRevision: bigint('source_revision', { mode: 'bigint' }).notNull(),
  simplifyDebts: boolean('simplify_debts').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const repayments = pgTable('repayments', {
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  tripId: uuid('trip_id').notNull(),
  payerMemberId: uuid('payer_member_id').notNull(),
  payeeMemberId: uuid('payee_member_id').notNull(),
  amountMinor: bigint('amount_minor', { mode: 'bigint' }).notNull(),
  currencyCode: char('currency_code', { length: 3 }).notNull(),
  minorUnit: smallint('minor_unit').notNull(),
  paidOn: date('paid_on').notNull(),
  kind: text('kind', { enum: ['independent', 'settlement'] }).notNull(),
  settlementId: uuid('settlement_id'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const settlementAdjustments = pgTable('settlement_adjustments', {
  settlementId: uuid('settlement_id').notNull(),
  ownerId: text('owner_id').notNull(),
  tripId: uuid('trip_id').notNull(),
  memberId: uuid('member_id').notNull(),
  currencyCode: char('currency_code', { length: 3 }).notNull(),
  numerator: numeric('numerator').notNull(),
  denominator: numeric('denominator').notNull(),
  minorUnit: smallint('minor_unit').notNull(),
});

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });

export const tripOperationKind = pgEnum('trip_operation_kind', [
  'move_to_trash',
  'restore',
  'purge',
  'save_thumbnail',
  'reset_thumbnail',
]);

export const tripOperationResultState = pgEnum('trip_operation_result_state', [
  'active',
  'trash',
  'purged',
]);

export const tripIdReservations = pgTable('trip_id_reservations', {
  tripId: uuid('trip_id').primaryKey(),
  ownerId: text('owner_id')
    .notNull()
    .references(() => user.id),
  reservedAt: timestamp('reserved_at', { withTimezone: true }).notNull().defaultNow(),
  purgedAt: timestamp('purged_at', { withTimezone: true }),
});

export const tripOperationReceipts = pgTable(
  'trip_operation_receipts',
  {
    ownerId: text('owner_id')
      .notNull()
      .references(() => user.id),
    operationId: uuid('operation_id').notNull(),
    tripId: uuid('trip_id').notNull(),
    kind: tripOperationKind('kind').notNull(),
    requestFingerprint: bytea('request_fingerprint').notNull(),
    resultState: tripOperationResultState('result_state').notNull(),
    resultLifecycleRevision: bigint('result_lifecycle_revision', { mode: 'bigint' }).notNull(),
    resultThumbnailRevision: bigint('result_thumbnail_revision', { mode: 'bigint' }).notNull(),
    resultThumbnailPresent: boolean('result_thumbnail_present'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.ownerId, table.operationId] })],
);

export const tripThumbnails = pgTable(
  'trip_thumbnails',
  {
    ownerId: text('owner_id').notNull(),
    tripId: uuid('trip_id').notNull(),
    imageWebp: bytea('image_webp').notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.ownerId, table.tripId] })],
);

export const tripClaimState = pgEnum('trip_claim_state', [
  'pending',
  'approved',
  'rejected',
  'cancelled',
]);

export const sharedOperationKind = pgEnum('shared_operation_kind', [
  'create_invitation',
  'revoke_invitation',
  'accept_invitation',
  'create_claim',
  'link_companion',
  'approve_claim',
  'reject_claim',
  'end_share',
  'create_expense',
  'update_expense',
  'delete_expense',
]);

export const tripInvitations = pgTable('trip_invitations', {
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  tripId: uuid('trip_id').notNull(),
  invitedEmail: text('invited_email').notNull(),
  invitedEmailKey: text('invited_email_key').notNull(),
  tokenDigest: bytea('token_digest').notNull(),
  acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const tripShares = pgTable('trip_shares', {
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  tripId: uuid('trip_id').notNull(),
  invitationId: uuid('invitation_id').notNull(),
  accountId: text('account_id')
    .notNull()
    .references(() => user.id),
  linkedMemberId: uuid('linked_member_id'),
  formerLinkedMemberId: uuid('former_linked_member_id'),
  joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
});

export const tripMemberClaims = pgTable('trip_member_claims', {
  id: uuid('id').primaryKey(),
  ownerId: text('owner_id').notNull(),
  tripId: uuid('trip_id').notNull(),
  shareId: uuid('share_id').notNull(),
  memberId: uuid('member_id'),
  requestedNickname: text('requested_nickname'),
  state: tripClaimState('state').notNull().default('pending'),
  requestedAt: timestamp('requested_at', { withTimezone: true }).notNull().defaultNow(),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
});

export const sharedOperationReceipts = pgTable(
  'shared_operation_receipts',
  {
    actorAccountId: text('actor_account_id')
      .notNull()
      .references(() => user.id),
    operationId: uuid('operation_id').notNull(),
    tripId: uuid('trip_id').notNull(),
    kind: sharedOperationKind('kind').notNull(),
    requestFingerprint: bytea('request_fingerprint').notNull(),
    resultId: uuid('result_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({
      name: 'shared_operation_receipts_pk',
      columns: [table.actorAccountId, table.operationId],
    }),
  ],
);
