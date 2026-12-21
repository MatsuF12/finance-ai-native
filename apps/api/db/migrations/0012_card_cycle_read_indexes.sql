-- Source: FS-29 (statement cycles), FS-39 (installments by card). Read paths only, no schema change.
-- The cycle list and the card installment list filter by card, so they need these indexes to avoid full scans.

CREATE INDEX idx_transaction_user_card_cycle ON "transaction" (user_id, card_id, statement_period);
CREATE INDEX idx_installment_plan_user_card ON installment_plan (user_id, card_id);
