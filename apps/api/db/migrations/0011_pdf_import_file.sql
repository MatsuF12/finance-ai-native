-- Source: upload metadata for the imports list (decision 2026-12-15). Only adds columns.
-- Names follow the English snake_case of the table (orchestration.md, section 2).
-- Deviations from schema.dbml: none in names, because the dbml has no such columns yet. The planned note is in the report.
-- All three are nullable: imports uploaded before this migration have no metadata.
-- created_at (already on pdf_import) is the upload time.

ALTER TABLE pdf_import
  ADD COLUMN original_filename text,
  ADD COLUMN byte_size integer,
  ADD COLUMN content_type text;
