-- Instance-level settings storage.
-- Stores configuration managed by the Super Admin dashboard (email/SMTP, etc.).
-- Each setting group is a row with a JSONB config column.

CREATE TABLE app.instance_settings (
  key TEXT PRIMARY KEY,
  config JSONB NOT NULL DEFAULT '{}',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE app.instance_settings IS 'Instance-level settings managed via Super Admin dashboard. Each row is a settings group (e.g., email, push).';
COMMENT ON COLUMN app.instance_settings.key IS 'Settings group identifier (e.g., email, push)';
COMMENT ON COLUMN app.instance_settings.config IS 'JSONB object with group-specific settings';
