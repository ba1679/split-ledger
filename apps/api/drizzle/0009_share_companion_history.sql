ALTER TABLE trip_shares
  ADD COLUMN former_linked_member_id uuid,
  ADD CONSTRAINT trip_shares_former_member_only_ended
    CHECK (ended_at IS NOT NULL OR former_linked_member_id IS NULL),
  ADD CONSTRAINT trip_shares_former_member_fk
    FOREIGN KEY (owner_id, trip_id, former_linked_member_id)
    REFERENCES trip_members(owner_id, trip_id, id) ON DELETE SET NULL (former_linked_member_id);

CREATE INDEX trip_shares_former_member_fk_idx
  ON trip_shares (owner_id, trip_id, former_linked_member_id)
  WHERE former_linked_member_id IS NOT NULL;
