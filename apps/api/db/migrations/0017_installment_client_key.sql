-- Client key for a plan declaration (ADR-046 pattern, FS-39). A retry with the same key returns the plan it already
-- created, so a repeated submit or a network retry never writes a second plan. NULL means no key, and NULLs never clash.
ALTER TABLE installment_plan ADD COLUMN client_key uuid;
ALTER TABLE installment_plan ADD CONSTRAINT uq_installment_plan_client_key UNIQUE (user_id, client_key);
