-- Source: schema.dbml (account.type, account.anchor_balance, account.anchor_cutoff_date); ADR-034, ADR-035 (accepted 2026-12-14 10:50).
-- Scope: FS-42. Only adds columns and a type. Existing rows keep their balances.
-- Deviations from schema.dbml and the brief, recorded on purpose:
--   1. The cutoff column is named anchor_cutoff_date, as in schema.dbml. The name anchor_date was rejected: the dbml does not declare it.
--   2. account_type has the four MVP values only. The investment type stays open (ADR-034).
--   3. Realignment of the anchor (ADR-035) is not built: no history table, the anchor is set at creation only.
--   4. actual_balance is not changed here. The application sets it to anchor_balance when the account is created.
--   5. Movements dated before anchor_cutoff_date do not move actual_balance (ADR-035). The rule runs in the application.

CREATE TYPE account_type AS ENUM ('checking_account', 'savings_account', 'digital_wallet', 'salary_account');

ALTER TABLE account
  ADD COLUMN type account_type NOT NULL DEFAULT 'checking_account',
  ADD COLUMN anchor_balance numeric(14,2) NOT NULL DEFAULT 0,
  ADD COLUMN anchor_cutoff_date date;
