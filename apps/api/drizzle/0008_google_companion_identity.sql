ALTER TABLE trip_members
  ADD COLUMN google_email_hint text,
  ADD COLUMN auto_created boolean NOT NULL DEFAULT false,
  DROP CONSTRAINT trip_members_trip_name_key_uq;

CREATE UNIQUE INDEX trip_members_trip_name_key_uq
  ON trip_members (trip_id, name_key)
  WHERE google_email_hint IS NULL;

UPDATE trip_member_claims SET state = 'cancelled', decided_at = now()
WHERE state = 'pending' AND requested_nickname IS NOT NULL;

ALTER TYPE shared_operation_kind ADD VALUE 'link_companion';
