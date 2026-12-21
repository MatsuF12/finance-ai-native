CREATE TABLE IF NOT EXISTS assistant_conversation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS assistant_message (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES assistant_conversation (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES "user" (id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL CHECK (char_length(content) <= 8000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX IF NOT EXISTS idx_assistant_conversation_user ON assistant_conversation (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_assistant_message_conversation ON assistant_message (conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_assistant_message_user ON assistant_message (user_id);

ALTER TABLE assistant_conversation ENABLE ROW LEVEL SECURITY;
ALTER TABLE assistant_message ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON assistant_conversation, assistant_message FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE REFERENCES, TRIGGER, TRUNCATE ON assistant_conversation, assistant_message FROM authenticated;
  END IF;
END $$;

DO $$
BEGIN
  IF to_regprocedure('auth.uid()') IS NULL THEN
    RETURN;
  END IF;

  DROP POLICY IF EXISTS tenant_isolation ON assistant_conversation;
  CREATE POLICY tenant_isolation ON assistant_conversation FOR ALL TO authenticated
    USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

  DROP POLICY IF EXISTS tenant_isolation ON assistant_message;
  CREATE POLICY tenant_isolation ON assistant_message FOR ALL TO authenticated
    USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
END $$;
