-- Source: schema.dbml (budget, category_budget, installment_plan, installment, transaction.category).
-- Deviations from schema.dbml, recorded on purpose:
--   1. category_budget and transaction.category use the category_name enum (0003), not a category table (B11).
--   2. category_budget has no budget_id and no category_id: one budget row per user, keyed by user_id; the category is the enum.
--   3. category_budget.start_month is new: carryover counts only months from the budget start (no inflated carryover).
--      The app sets it from the injected clock when the category is created. The column has no database default.
--   4. installment_plan.origin_transaction_id is absent: P4 creates the group without an original posting (open point).
--   5. installment_plan.remaining_installments is absent: it can be derived from the installments (open point).
--   6. installment_plan.description is extra: the chat declaration needs a label for the group.
--   7. installment has user_id (tenant isolation). Settlement columns come in 0005.
--   8. installment.origin_reference is absent: the PDF line or chat declaration that created the row is not recorded yet.
--   9. reserve_movement comes in 0005. Until then the central reserve is a balance only.
--  10. budget.period_end_day is not used: the period runs from period_start_day to the day before the next start.
--      The app neither reads nor writes it, so it keeps the default 31.

ALTER TABLE "transaction" ADD COLUMN category category_name;
CREATE INDEX idx_transaction_user_category_competence ON "transaction" (user_id, category, competence_month);

CREATE TABLE budget (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES "user" (id),
  period_start_day smallint NOT NULL DEFAULT 1 CHECK (period_start_day BETWEEN 1 AND 31),
  period_end_day smallint NOT NULL DEFAULT 31 CHECK (period_end_day BETWEEN 1 AND 31),
  reserve_balance numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE reserve_mode AS ENUM ('automatic', 'confirmation');

CREATE TABLE category_budget (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  category category_name NOT NULL,
  limit_amount numeric(14,2) NOT NULL DEFAULT 0,
  carryover_window_months smallint NOT NULL DEFAULT 3 CHECK (carryover_window_months BETWEEN 1 AND 12),
  reserve_mode reserve_mode NOT NULL DEFAULT 'confirmation',
  start_month date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_category_budget UNIQUE (user_id, category)
);

CREATE TYPE installment_status AS ENUM ('planned', 'paid', 'orphan');

CREATE TABLE installment_plan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  card_id uuid REFERENCES card (id),
  description varchar NOT NULL,
  total_amount numeric(14,2) NOT NULL,
  installment_count smallint NOT NULL CHECK (installment_count > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_installment_plan_user_id ON installment_plan (user_id);

CREATE TABLE installment (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  installment_plan_id uuid NOT NULL REFERENCES installment_plan (id),
  number smallint NOT NULL CHECK (number > 0),
  planned_amount numeric(14,2) NOT NULL,
  planned_date date NOT NULL,
  status installment_status NOT NULL DEFAULT 'planned',
  CONSTRAINT uq_installment_number UNIQUE (installment_plan_id, number)
);

CREATE INDEX idx_installment_user_planned ON installment (user_id, planned_date);
