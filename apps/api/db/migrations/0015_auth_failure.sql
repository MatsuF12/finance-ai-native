-- Failed attempts per key (cron routes, ADR-046). Shared by every API instance. No user_id: it is infrastructure, not tenant data.
CREATE TABLE auth_failure (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL,
  failures integer NOT NULL CHECK (failures > 0)
);
