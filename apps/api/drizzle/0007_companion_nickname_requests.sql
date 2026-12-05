ALTER TABLE trip_member_claims
  ALTER COLUMN member_id DROP NOT NULL,
  ADD COLUMN requested_nickname text,
  ADD CONSTRAINT trip_member_claims_target_check CHECK (
    (member_id IS NOT NULL AND requested_nickname IS NULL)
    OR (member_id IS NULL AND char_length(requested_nickname) BETWEEN 1 AND 60
        AND btrim(requested_nickname) <> '' AND requested_nickname IS NOT NULL)
  );
