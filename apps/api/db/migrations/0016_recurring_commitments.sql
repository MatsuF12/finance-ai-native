-- Recurring fixed costs (decision 2026-12-09 00:13). A recurring plan is a series of monthly rows that count as
-- commitments until a posting settles each row, exactly like an installment. "installment" stays the default for every
-- existing plan.
ALTER TABLE installment_plan ADD COLUMN kind varchar NOT NULL DEFAULT 'installment'
  CHECK (kind IN ('installment', 'recurring'));
