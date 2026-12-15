-- Upload only stores the file. Extraction waits for the batch confirmation (FS-48, decision 2026-12-14).
ALTER TYPE import_status ADD VALUE 'staged';
