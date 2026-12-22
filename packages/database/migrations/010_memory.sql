CREATE TABLE taste_memory (
 user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
 forget_through bigint NOT NULL DEFAULT 0,
 choices jsonb NOT NULL DEFAULT '{}'::jsonb
);
