CREATE TABLE IF NOT EXISTS mall_records (
  id UUID PRIMARY KEY,
  mall_name TEXT NOT NULL,
  manager TEXT NOT NULL DEFAULT '',
  api_location TEXT NOT NULL DEFAULT '',
  admin_url TEXT NOT NULL DEFAULT '',
  login_auth TEXT NOT NULL DEFAULT '',
  option_delete TEXT NOT NULL DEFAULT '',
  option_add TEXT NOT NULL DEFAULT '',
  option_extra_price TEXT NOT NULL DEFAULT '',
  features JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS mall_records_updated_at_idx
  ON mall_records (updated_at DESC);
