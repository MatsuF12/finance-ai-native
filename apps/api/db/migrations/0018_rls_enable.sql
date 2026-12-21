-- Row level security on every table in public, with no policies (deny by default for anon and authenticated).
-- The API connects with the table owner role (DATABASE_URL), which bypasses RLS, so it keeps working.
-- The Supabase Data API (anon and authenticated keys) can no longer read or write these tables.
-- Per-user policies are a later step; this closes the exposure first (ADR-046 pre-deploy, item A1).
ALTER TABLE "user" ENABLE ROW LEVEL SECURITY;
ALTER TABLE account ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_failure ENABLE ROW LEVEL SECURITY;
ALTER TABLE budget ENABLE ROW LEVEL SECURITY;
ALTER TABLE card ENABLE ROW LEVEL SECURITY;
ALTER TABLE category_budget ENABLE ROW LEVEL SECURITY;
ALTER TABLE category_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_summary ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_confirmation ENABLE ROW LEVEL SECURITY;
ALTER TABLE installment ENABLE ROW LEVEL SECURITY;
ALTER TABLE installment_plan ENABLE ROW LEVEL SECURITY;
ALTER TABLE pdf_import ENABLE ROW LEVEL SECURITY;
ALTER TABLE pdf_import_line ENABLE ROW LEVEL SECURITY;
ALTER TABLE reserve_movement ENABLE ROW LEVEL SECURITY;
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE statement ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transaction" ENABLE ROW LEVEL SECURITY;
ALTER TABLE transfer ENABLE ROW LEVEL SECURITY;
