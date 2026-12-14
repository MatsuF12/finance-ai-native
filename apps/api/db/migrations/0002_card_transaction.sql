-- Source: schema.dbml (cartao, lancamento), renamed to card and transaction.
-- Minimal slice for P2: statement, pdf_import, category, installment and transfer wait for P3 to P5.
-- Only the correction type exists (FS-06, B7).

CREATE TYPE transaction_type AS ENUM ('correction');
CREATE TYPE transaction_origin AS ENUM ('MANUAL');
CREATE TYPE confidence_level AS ENUM ('high', 'reduced', 'undefined');

CREATE TABLE card (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  account_id uuid REFERENCES account (id),
  name varchar(50) NOT NULL,
  issuer varchar,
  brand varchar,
  closing_day smallint NOT NULL,
  due_day smallint NOT NULL,
  payment_day smallint,
  actual_limit numeric(14,2),
  configured_limit numeric(14,2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_card_user_id ON card (user_id);
CREATE INDEX idx_card_account_id ON card (account_id);

CREATE TABLE "transaction" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  account_id uuid REFERENCES account (id),
  card_id uuid REFERENCES card (id),
  purchase_date date NOT NULL,
  competence_month date NOT NULL,
  statement_period date,
  amount numeric(14,2) NOT NULL,
  description varchar NOT NULL,
  merchant varchar NOT NULL,
  location varchar,
  tags text[] NOT NULL DEFAULT '{}',
  type transaction_type NOT NULL,
  origin transaction_origin NOT NULL,
  confidence_level confidence_level NOT NULL DEFAULT 'undefined',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_transaction_user_date ON "transaction" (user_id, purchase_date);
CREATE INDEX idx_transaction_user_competence ON "transaction" (user_id, competence_month);
