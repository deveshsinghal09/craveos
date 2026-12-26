ALTER TABLE users ADD COLUMN supabase_identity text UNIQUE;
ALTER TABLE users DROP CONSTRAINT users_check;
ALTER TABLE users ADD CONSTRAINT users_identity CHECK (
  (evaluation AND email IS NULL AND supabase_identity IS NULL) OR
  (NOT evaluation AND num_nonnulls(email,supabase_identity)=1)
);
CREATE TABLE pending_profiles (
  digest bytea PRIMARY KEY,
  identity_key text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now()+interval '10 minutes'
);
