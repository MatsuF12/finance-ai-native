DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON budget_category FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE REFERENCES, TRIGGER, TRUNCATE ON budget_category FROM authenticated;
  END IF;
END $$;

DO $$
DECLARE
  owned_tables text[] := ARRAY[
    'account', 'budget', 'budget_category', 'card', 'category_budget', 'category_history', 'financial_summary',
    'import_confirmation', 'installment', 'installment_plan', 'pdf_import', 'pdf_import_line',
    'reserve_movement', 'statement', 'transaction', 'transfer'
  ];
  t text;
BEGIN
  IF to_regprocedure('auth.uid()') IS NULL THEN
    RETURN;
  END IF;

  FOREACH t IN ARRAY owned_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()))',
      t
    );
  END LOOP;

  DROP POLICY IF EXISTS tenant_isolation ON "user";
  CREATE POLICY tenant_isolation ON "user" FOR ALL TO authenticated
    USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));
END $$;

CREATE INDEX IF NOT EXISTS idx_transaction_account ON "transaction" (account_id);
CREATE INDEX IF NOT EXISTS idx_transaction_card ON "transaction" (card_id);
CREATE INDEX IF NOT EXISTS idx_pdf_import_account ON pdf_import (account_id);
CREATE INDEX IF NOT EXISTS idx_pdf_import_card ON pdf_import (card_id);
