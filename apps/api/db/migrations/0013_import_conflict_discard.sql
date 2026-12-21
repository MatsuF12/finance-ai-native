-- Source: FS-28 layer 1 (a different hash for the same account and period is a conflict for the user) and the
-- safe discard of staged imports (FS-26, FS-48). Adds enum values only: PostgreSQL cannot use a value added in the
-- same transaction, so the index and the table that use them come in 0014.
ALTER TYPE import_status ADD VALUE 'conflict';
ALTER TYPE import_status ADD VALUE 'discarded';
