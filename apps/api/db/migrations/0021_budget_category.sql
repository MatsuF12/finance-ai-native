CREATE TABLE budget_category (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  name varchar(40) NOT NULL CHECK (char_length(name) BETWEEN 1 AND 40),
  position smallint NOT NULL CHECK (position > 0),
  CONSTRAINT uq_budget_category_name UNIQUE (user_id, name)
);

INSERT INTO budget_category (user_id, name, position)
SELECT u.id, d.name, d.position
FROM "user" u
CROSS JOIN (VALUES ('food', 1), ('transport', 2), ('housing', 3)) AS d (name, position)
ON CONFLICT (user_id, name) DO NOTHING;

ALTER TABLE category_budget ALTER COLUMN category TYPE varchar(40) USING category::text;

ALTER TABLE category_budget
  ADD CONSTRAINT fk_category_budget_name FOREIGN KEY (user_id, category) REFERENCES budget_category (user_id, name);

ALTER TABLE budget_category ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF to_regprocedure('auth.uid()') IS NULL THEN
    RETURN;
  END IF;
  DROP POLICY IF EXISTS tenant_isolation ON budget_category;
  CREATE POLICY tenant_isolation ON budget_category FOR ALL TO authenticated
    USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
END $$;
