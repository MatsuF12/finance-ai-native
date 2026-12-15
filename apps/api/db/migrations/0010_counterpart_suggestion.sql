-- Source: decision 2026-12-14 15:05 (PDF line counterpart suggestion), FS-47, FS-43, FS-48.
-- A line that names another own account is a suggestion until the user confirms it on the review screen.
-- Only the confirmed counterpart posts a transfer leg (at the save, FS-27). Pairing stays by amount and date.

CREATE TYPE counterpart_status AS ENUM ('suggested', 'confirmed', 'none');

ALTER TABLE pdf_import_line
  ADD COLUMN counterpart_account_id uuid REFERENCES account (id),
  ADD COLUMN counterpart_status counterpart_status NOT NULL DEFAULT 'none';
