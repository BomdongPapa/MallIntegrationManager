CREATE TABLE IF NOT EXISTS mall_records (
  id TEXT PRIMARY KEY,
  mall_name TEXT NOT NULL,
  mall_script TEXT NOT NULL DEFAULT '',
  mall_url TEXT NOT NULL DEFAULT '',
  manager TEXT NOT NULL DEFAULT '',
  mall_manager TEXT NOT NULL DEFAULT '',
  api_location TEXT NOT NULL DEFAULT '',
  admin_url TEXT NOT NULL DEFAULT '',
  login_auth TEXT NOT NULL DEFAULT '',
  option_delete TEXT NOT NULL DEFAULT '',
  option_add TEXT NOT NULL DEFAULT '',
  option_extra_price TEXT NOT NULL DEFAULT '',
  features JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Keep existing UUID identifiers while allowing name-only objects to use their
-- name directly as an identifier.
ALTER TABLE mall_records
  ALTER COLUMN id TYPE TEXT USING id::text;

ALTER TABLE mall_records
  ADD COLUMN IF NOT EXISTS mall_script TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS mall_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS mall_manager TEXT NOT NULL DEFAULT '';

ALTER TABLE mall_records
  DROP COLUMN IF EXISTS development_status,
  DROP COLUMN IF EXISTS development_completion_date,
  DROP COLUMN IF EXISTS manager_contact_date;

CREATE INDEX IF NOT EXISTS mall_records_updated_at_idx
  ON mall_records (updated_at DESC);
