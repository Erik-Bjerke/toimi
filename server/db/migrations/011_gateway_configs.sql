-- Gateway configuration storage.
-- Stores payment gateway credentials and settings, encrypted at rest.
-- Managed via the Super Admin dashboard, not environment variables.

CREATE TABLE app.gateway_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gateway_name TEXT NOT NULL UNIQUE,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  config JSONB NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure only one default gateway at a time
CREATE UNIQUE INDEX idx_gateway_configs_default ON app.gateway_configs (is_default) WHERE is_default = TRUE;

COMMENT ON TABLE app.gateway_configs IS 'Payment gateway credentials and settings. Secret values in the config JSONB are encrypted by the application layer before storage.';
COMMENT ON COLUMN app.gateway_configs.gateway_name IS 'Unique gateway identifier matching the registered module name (e.g., stripe, mollie)';
COMMENT ON COLUMN app.gateway_configs.config IS 'JSONB object with gateway-specific settings. Secret fields are encrypted by the app layer.';
