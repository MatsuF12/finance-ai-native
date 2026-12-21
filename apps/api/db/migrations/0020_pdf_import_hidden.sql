ALTER TABLE pdf_import
  ADD COLUMN IF NOT EXISTS hidden_at timestamptz;
