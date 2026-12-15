-- Source: functional-specification FS-22, ADR-024 (in-app summary, no e-mail), decision 2026-12-08 22:31.
-- Scope: FS-22 only. Figures are read from the dashboard (FS-07, FS-35); no LLM and no new calculation.
-- Deviations from schema.dbml, recorded on purpose:
--   1. financial_summary is not in schema.dbml. It stores the in-app summary, one row per user and day.
--   2. uq_financial_summary_day makes the daily cron idempotent: a retry for the same day writes nothing.
--   3. The per-user frequency and hour (FS-22, ADR-024) are not stored. The cron runs once a day for everyone.

CREATE TABLE financial_summary (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  summary_date date NOT NULL,
  competence_month date NOT NULL,
  spend_left numeric(14,2) NOT NULL,
  month_total numeric(14,2) NOT NULL,
  commitments_total numeric(14,2) NOT NULL,
  reserve_balance numeric(14,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_financial_summary_day UNIQUE (user_id, summary_date)
);

CREATE INDEX idx_financial_summary_user ON financial_summary (user_id, summary_date);
