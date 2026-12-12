-- Source: schema.dbml (usuario, conta), renamed to user and account. Minimal slice: tipo, saldo_ancora and data_corte_ancora wait for ADR-034 and ADR-035.

-- "user" is quoted: USER is a reserved word in Postgres.
CREATE TABLE "user" (
  id uuid PRIMARY KEY,
  email varchar NOT NULL UNIQUE,
  name varchar NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE account (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  parent_id uuid REFERENCES account (id),
  name varchar NOT NULL,
  institution varchar,
  actual_balance numeric(14,2) NOT NULL DEFAULT 0,
  projected_balance numeric(14,2) NOT NULL DEFAULT 0,
  projected_balance_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_account_user_id ON account (user_id);
