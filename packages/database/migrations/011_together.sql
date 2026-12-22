ALTER TABLE group_orders ADD COLUMN name text NOT NULL DEFAULT 'Shared meal' CHECK(length(name) BETWEEN 1 AND 60),
 ADD COLUMN invite_until timestamptz;
UPDATE group_orders SET invite_digest=NULL;
ALTER TABLE group_members ADD COLUMN seat bigint GENERATED ALWAYS AS IDENTITY;
CREATE TABLE group_activity (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 group_id uuid NOT NULL REFERENCES group_orders ON DELETE CASCADE,
 user_id uuid NOT NULL,
 action text NOT NULL,
 at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(group_id,user_id) REFERENCES group_members ON DELETE CASCADE
);
CREATE INDEX group_feed ON group_activity(group_id,id DESC);
