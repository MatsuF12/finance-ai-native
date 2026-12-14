-- Source: schema.dbml (transaction_type, statement, installment.settlement_transaction_id, reserve_movement).
-- Transaction types normal and statement_payment: approved by the user 2026-12-14; decisions.md entry pending.
-- The other types stay out of the MVP.
-- Deviations from schema.dbml, recorded on purpose:
--   1. statement has no status column: a row exists only once the statement is paid (P4 writes only paid rows).
--   2. statement has no closing_date, due_date, type or pdf_import_id: P4 writes only paid statements; imported PDFs come later.
--   3. statement.total_amount has no default and must be negative, and paid_at is NOT NULL: a row exists only once paid.
--   4. statement.payment_transaction_id is extra: it links the payment transaction that settled the statement.
--   5. reserve_movement has no budget_id and no transaction_id: category_budget_id identifies the budget; the causing transaction is not recorded yet.
--   6. reserve_movement has user_id (tenant isolation) and period_month, with one row per category, period and type,
--      so a window closes once (FS-04) and an overrun is recorded once per period (FS-37).
--   7. reserve_movement.amount may be zero: an overrun the reserve no longer covers is set back to zero, and the row stays.
--   8. installment has no actual_amount: the settlement transaction holds the paid amount.

ALTER TYPE transaction_type ADD VALUE 'normal';
ALTER TYPE transaction_type ADD VALUE 'statement_payment';

CREATE TABLE statement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  card_id uuid NOT NULL REFERENCES card (id),
  period_start date NOT NULL,
  total_amount numeric(14,2) NOT NULL CHECK (total_amount < 0),
  paid_at date NOT NULL,
  payment_transaction_id uuid NOT NULL UNIQUE REFERENCES "transaction" (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_statement_card_period UNIQUE (card_id, period_start)
);

CREATE INDEX idx_statement_user_id ON statement (user_id);

ALTER TABLE installment
  ADD COLUMN settlement_transaction_id uuid REFERENCES "transaction" (id),
  ADD COLUMN actual_date date;

CREATE TYPE reserve_movement_type AS ENUM ('surplus_inflow', 'overspend_outflow');

CREATE TABLE reserve_movement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  category_budget_id uuid NOT NULL REFERENCES category_budget (id),
  period_month date NOT NULL,
  type reserve_movement_type NOT NULL,
  amount numeric(14,2) NOT NULL CHECK (amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_reserve_movement_period UNIQUE (category_budget_id, period_month, type)
);

CREATE INDEX idx_reserve_movement_user_id ON reserve_movement (user_id);
