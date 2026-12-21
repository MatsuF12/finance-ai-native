-- Per-tenant policies on top of 0018. The tenant is the user: the API resolves the user from the JWT `sub`
-- claim (auth.middleware.ts), and auth.uid() reads that same claim, so the policies match the API.
-- The API connects as the table owner and bypasses RLS; these policies only govern the Supabase Data API.
-- Guarded so the migration also runs on PGlite (tests), which has no auth schema or Supabase roles.

-- anon has no access at all. authenticated keeps the DML it needs, limited by the policies below.
-- TRUNCATE, REFERENCES and TRIGGER bypass or escape RLS, so they are revoked from authenticated.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE REFERENCES, TRIGGER, TRUNCATE ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON auth_failure, schema_migrations FROM authenticated;
  END IF;
END $$;

DO $$
DECLARE
  owned_tables text[] := ARRAY[
    'account', 'budget', 'card', 'category_budget', 'category_history', 'financial_summary',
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
      'CREATE POLICY tenant_isolation ON %I FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())',
      t
    );
  END LOOP;

  DROP POLICY IF EXISTS tenant_isolation ON "user";
  CREATE POLICY tenant_isolation ON "user" FOR ALL TO authenticated
    USING (id = auth.uid()) WITH CHECK (id = auth.uid());
END $$;
