-- Deploy with the existing API writers paused while the new API applies this migration.
ALTER TABLE expenses
  ADD COLUMN creator_account_id text,
  ADD COLUMN revision bigint NOT NULL DEFAULT 0;

UPDATE expenses SET creator_account_id = owner_id;

-- Run the existing deferred share check before altering the updated table.
SET CONSTRAINTS expenses_require_shares IMMEDIATE;
ALTER TABLE expenses
  ALTER COLUMN creator_account_id SET NOT NULL,
  ADD CONSTRAINT expenses_creator_account_fk FOREIGN KEY (creator_account_id) REFERENCES auth."user"(id) ON DELETE RESTRICT,
  ADD CONSTRAINT expenses_revision_nonnegative CHECK (revision >= 0);
SET CONSTRAINTS expenses_require_shares DEFERRED;
CREATE INDEX expenses_creator_trip_id_idx ON expenses (creator_account_id, trip_id, id);

CREATE TABLE trip_invitations (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  trip_id uuid NOT NULL,
  invited_email text NOT NULL,
  invited_email_key text NOT NULL,
  token_digest bytea NOT NULL UNIQUE CHECK (octet_length(token_digest) = 32),
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT trip_invitations_owner_trip_id_uq UNIQUE (owner_id, trip_id, id),
  CONSTRAINT trip_invitations_trip_fk FOREIGN KEY (owner_id, trip_id) REFERENCES trips(owner_id, id) ON DELETE RESTRICT,
  CONSTRAINT trip_invitations_status_check CHECK (accepted_at IS NULL OR revoked_at IS NULL)
);
CREATE INDEX trip_invitations_owner_trip_email_idx ON trip_invitations (owner_id, trip_id, invited_email_key);
CREATE UNIQUE INDEX trip_invitations_pending_email_uq ON trip_invitations (trip_id, invited_email_key)
  WHERE accepted_at IS NULL AND revoked_at IS NULL;

CREATE TABLE trip_shares (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  trip_id uuid NOT NULL,
  invitation_id uuid NOT NULL UNIQUE,
  account_id text NOT NULL REFERENCES auth."user"(id) ON DELETE RESTRICT,
  linked_member_id uuid,
  joined_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  CONSTRAINT trip_shares_owner_trip_id_uq UNIQUE (owner_id, trip_id, id),
  CONSTRAINT trip_shares_trip_fk FOREIGN KEY (owner_id, trip_id) REFERENCES trips(owner_id, id) ON DELETE RESTRICT,
  CONSTRAINT trip_shares_invitation_fk FOREIGN KEY (owner_id, trip_id, invitation_id)
    REFERENCES trip_invitations(owner_id, trip_id, id) ON DELETE RESTRICT,
  CONSTRAINT trip_shares_linked_member_fk FOREIGN KEY (owner_id, trip_id, linked_member_id)
    REFERENCES trip_members(owner_id, trip_id, id) ON DELETE RESTRICT,
  CONSTRAINT trip_shares_ended_unlinked CHECK (ended_at IS NULL OR linked_member_id IS NULL)
);
CREATE INDEX trip_shares_account_active_idx ON trip_shares (account_id, ended_at, trip_id);
CREATE INDEX trip_shares_linked_member_fk_idx ON trip_shares (owner_id, trip_id, linked_member_id);
CREATE UNIQUE INDEX trip_shares_active_account_uq ON trip_shares (trip_id, account_id) WHERE ended_at IS NULL;
CREATE UNIQUE INDEX trip_shares_active_member_uq ON trip_shares (trip_id, linked_member_id)
  WHERE ended_at IS NULL AND linked_member_id IS NOT NULL;

CREATE TYPE trip_claim_state AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
CREATE TABLE trip_member_claims (
  id uuid PRIMARY KEY,
  owner_id text NOT NULL,
  trip_id uuid NOT NULL,
  share_id uuid NOT NULL,
  member_id uuid NOT NULL,
  state trip_claim_state NOT NULL DEFAULT 'pending',
  requested_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  CONSTRAINT trip_member_claims_owner_trip_id_uq UNIQUE (owner_id, trip_id, id),
  CONSTRAINT trip_member_claims_share_fk FOREIGN KEY (owner_id, trip_id, share_id)
    REFERENCES trip_shares(owner_id, trip_id, id) ON DELETE RESTRICT,
  CONSTRAINT trip_member_claims_member_fk FOREIGN KEY (owner_id, trip_id, member_id)
    REFERENCES trip_members(owner_id, trip_id, id) ON DELETE CASCADE,
  CONSTRAINT trip_member_claims_decision_check CHECK ((state = 'pending') = (decided_at IS NULL))
);
CREATE INDEX trip_member_claims_share_state_idx ON trip_member_claims (share_id, state, requested_at, id);
CREATE INDEX trip_member_claims_member_state_idx ON trip_member_claims (owner_id, trip_id, member_id, state);
CREATE UNIQUE INDEX trip_member_claims_pending_share_uq ON trip_member_claims (share_id) WHERE state = 'pending';

CREATE TYPE shared_operation_kind AS ENUM (
  'create_invitation', 'revoke_invitation', 'accept_invitation', 'create_claim', 'approve_claim',
  'reject_claim', 'end_share', 'create_expense', 'update_expense', 'delete_expense'
);
CREATE TABLE shared_operation_receipts (
  actor_account_id text NOT NULL REFERENCES auth."user"(id) ON DELETE RESTRICT,
  operation_id uuid NOT NULL,
  trip_id uuid NOT NULL,
  kind shared_operation_kind NOT NULL,
  request_fingerprint bytea NOT NULL CHECK (octet_length(request_fingerprint) = 32),
  result_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT shared_operation_receipts_pk PRIMARY KEY (actor_account_id, operation_id)
);
CREATE INDEX shared_operation_receipts_actor_trip_idx ON shared_operation_receipts (actor_account_id, trip_id, created_at, operation_id);
CREATE TRIGGER shared_operation_receipts_immutable BEFORE UPDATE OR DELETE ON shared_operation_receipts
  FOR EACH ROW EXECUTE FUNCTION app_immutable_trip_receipt();

-- Sharing history is removed with the trip. Minimal receipts survive independently.
CREATE OR REPLACE FUNCTION app_purge_trip(owner_key text, trip_key uuid) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER AS $$
DECLARE previous_owner text := current_setting('app.purge_owner_id',true);
        previous_trip text := current_setting('app.purge_trip_id',true);
BEGIN
 PERFORM 1 FROM trips WHERE owner_id=owner_key AND id=trip_key AND deleted_at IS NOT NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Purge requires an owned trash trip' USING ERRCODE='23514'; END IF;
 PERFORM set_config('app.purge_owner_id',owner_key,true);
 PERFORM set_config('app.purge_trip_id',trip_key::text,true);
 DELETE FROM trip_member_claims WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM trip_shares WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM trip_invitations WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM settlement_adjustments WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM repayments WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM settlements WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM expense_shares WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM expenses WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM trip_members WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM trip_thumbnails WHERE owner_id=owner_key AND trip_id=trip_key;
 DELETE FROM trips WHERE owner_id=owner_key AND id=trip_key;
 UPDATE trip_id_reservations SET purged_at=now() WHERE owner_id=owner_key AND trip_id=trip_key;
 PERFORM set_config('app.purge_owner_id',coalesce(previous_owner,''),true);
 PERFORM set_config('app.purge_trip_id',coalesce(previous_trip,''),true);
EXCEPTION WHEN OTHERS THEN
 PERFORM set_config('app.purge_owner_id',coalesce(previous_owner,''),true);
 PERFORM set_config('app.purge_trip_id',coalesce(previous_trip,''),true);
 RAISE;
END $$;
