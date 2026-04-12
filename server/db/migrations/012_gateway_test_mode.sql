-- Add test/live mode support to gateway configs.
-- Each gateway stores separate test and live credentials.
-- The `mode` column controls which set of credentials is active.

ALTER TABLE app.gateway_configs
  ADD COLUMN mode TEXT NOT NULL DEFAULT 'test' CHECK (mode IN ('test', 'live')),
  ADD COLUMN test_config JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN live_config JSONB NOT NULL DEFAULT '{}';

-- Migrate existing config data into test_config (assume existing configs were test)
UPDATE app.gateway_configs SET test_config = config WHERE config != '{}';

COMMENT ON COLUMN app.gateway_configs.mode IS 'Active credential mode: test or live';
COMMENT ON COLUMN app.gateway_configs.test_config IS 'Test/sandbox credentials';
COMMENT ON COLUMN app.gateway_configs.live_config IS 'Production credentials';
