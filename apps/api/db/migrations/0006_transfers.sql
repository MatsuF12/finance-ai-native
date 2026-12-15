-- Source: schema.dbml (transaction_type.transfer, transfer, transfer_type, transfer_status, classification_origin).
-- Scope: FS-43 and FS-44. Account type and anchor columns are not added (ADR-034, ADR-035 proposed).
-- Deviations from schema.dbml, recorded on purpose:
--   1. transfer.outflow_transaction_id and inflow_transaction_id are both nullable. A leg waits alone (pending)
--      until its pair arrives; a row with both legs is a matched pair. schema.dbml requires the outflow.
--   2. transfer.user_id is kept for tenant isolation (FS-20).
--   3. transfer.amount is the absolute value of the leg, so both legs of a pair share one reference amount.

ALTER TYPE transaction_type ADD VALUE 'transfer';

CREATE TYPE transfer_type AS ENUM ('internal', 'external');
CREATE TYPE transfer_status AS ENUM ('pending', 'matched', 'confirmed');
CREATE TYPE classification_origin AS ENUM ('inferred', 'manual', 'pending');

CREATE TABLE transfer (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  outflow_transaction_id uuid UNIQUE REFERENCES "transaction" (id),
  inflow_transaction_id uuid UNIQUE REFERENCES "transaction" (id),
  type transfer_type,
  status transfer_status NOT NULL DEFAULT 'pending',
  classification_origin classification_origin NOT NULL DEFAULT 'pending',
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT transfer_has_leg CHECK (outflow_transaction_id IS NOT NULL OR inflow_transaction_id IS NOT NULL)
);

CREATE INDEX idx_transfer_user_status ON transfer (user_id, status);
