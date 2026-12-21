-- Source: FS-28 layer 2 (confirmation key minted before any write; Postgres is the source of truth) and FS-28
-- layer 1 (a discarded import frees its hash, like a failed one). The discarded file stays in storage, so nothing is lost.
DROP INDEX uq_pdf_import_hash;
CREATE UNIQUE INDEX uq_pdf_import_hash ON pdf_import (user_id, file_hash) WHERE status NOT IN ('failed', 'discarded');
CREATE INDEX idx_pdf_import_account_period ON pdf_import (user_id, account_id, period_start, period_end);

CREATE TYPE confirmation_status AS ENUM ('processing', 'confirmed', 'failed');

CREATE TABLE import_confirmation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES "user" (id),
  pdf_import_id uuid NOT NULL REFERENCES pdf_import (id),
  idempotency_key varchar(64) NOT NULL,
  status confirmation_status NOT NULL DEFAULT 'processing',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_import_confirmation_key UNIQUE (user_id, idempotency_key)
);
