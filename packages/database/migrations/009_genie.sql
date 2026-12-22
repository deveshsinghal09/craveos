ALTER TABLE conversation_sessions
 ADD COLUMN genie boolean NOT NULL DEFAULT false,
 ADD COLUMN state jsonb NOT NULL DEFAULT '{}',
 ADD COLUMN revision integer NOT NULL DEFAULT 0,
 ADD COLUMN lease uuid,
 ADD COLUMN lease_until timestamptz;
CREATE UNIQUE INDEX active_genie ON conversation_sessions(user_id) WHERE genie;
ALTER TABLE conversation_messages ADD COLUMN usage jsonb;
CREATE INDEX recent_messages ON conversation_messages(session_id,id DESC);
