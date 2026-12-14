-- Source: schema.dbml (importacao_pdf -> pdf_import, category_history), names per decisions.md 2026-12-11 23:00.
-- Extracted rows are staged in pdf_import_line until the import is confirmed; they do not enter "transaction" yet.
--
-- Deviations from schema.dbml, recorded on purpose:
--   1. pdf_import_line is a staging table. It is not in schema.dbml.
--   2. uq_pdf_import_hash is partial (WHERE status <> 'failed'). A failed import frees its hash, so the same
--      file can be retried (P3 review decision, not yet in decisions.md). The dbml declares a plain unique index.
--   3. category_history points to pdf_import_line (staging) instead of transaction, because no transaction
--      exists before the import is confirmed.
--   4. category_history keeps suggested_category and final_category only. The dbml declares no source or
--      previous_category field; the append-only rows keep the order. A row is written only when the user confirms.
--   5. Categories are the category_name enum, not a foreign key to category. The list is PROVISIONAL: the final
--      list is open, and the three values are the examples from the decision text (FS-17).
--   6. Confidence is 'high' for a PDF whose layout matched (decision 2026-12-11 00:01, ADR-033). 'undefined'
--      stays as the column default. A line with no matched row is never stored, so 'undefined' is never written.

-- Origin and confidence are required on every imported line (2026-12-11 00:01).
ALTER TYPE transaction_origin ADD VALUE 'PDF';

CREATE TYPE import_status AS ENUM ('processing', 'audit_pending', 'under_review', 'confirmed', 'failed');
-- PROVISIONAL: the final category list is open (FS-17). Changing it needs a new migration.
CREATE TYPE category_name AS ENUM ('food', 'transport', 'housing');

CREATE TABLE pdf_import (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  account_id uuid REFERENCES account (id),
  card_id uuid REFERENCES card (id),
  file_hash varchar(64) NOT NULL,
  r2_key varchar NOT NULL,
  period_start date,
  period_end date,
  statement_total numeric(14,2),
  status import_status NOT NULL DEFAULT 'processing',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_pdf_import_hash ON pdf_import (user_id, file_hash) WHERE status <> 'failed';
CREATE INDEX idx_pdf_import_period_card ON pdf_import (user_id, card_id, period_start);

CREATE TABLE pdf_import_line (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  pdf_import_id uuid NOT NULL REFERENCES pdf_import (id),
  line_position integer NOT NULL,
  purchase_date date NOT NULL,
  description varchar NOT NULL,
  amount numeric(14,2) NOT NULL,
  flagged boolean NOT NULL DEFAULT false,
  reviewed boolean NOT NULL DEFAULT false,
  origin transaction_origin NOT NULL,
  confidence_level confidence_level NOT NULL,
  suggested_category category_name,
  category category_name,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_pdf_import_line_position UNIQUE (pdf_import_id, line_position)
);

CREATE TABLE category_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  pdf_import_line_id uuid NOT NULL REFERENCES pdf_import_line (id),
  suggested_category category_name,
  final_category category_name NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_category_history_user ON category_history (user_id);
CREATE INDEX idx_category_history_line ON category_history (pdf_import_line_id);
