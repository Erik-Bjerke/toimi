/**
 * Gateway config store — reads and writes gateway configurations from the database.
 *
 * Each gateway stores separate test and live credentials. The `mode` field
 * controls which set is active. The store resolves the active config
 * transparently — callers always get the credentials for the current mode.
 */

import { sql } from '../db/index.js'

/** @type {Map<string, { test: Object, live: Object }>} gateway name → configs by mode */
const configCache = new Map()

/** @type {Map<string, { enabled: boolean, isDefault: boolean, mode: string }>} */
const statusCache = new Map()

let loaded = false

/**
 * Load all gateway configs from the database into the cache.
 * @param {Map<string, import('./paymentGateway.js').default>} gateways
 * @returns {Promise<void>}
 */
export async function loadConfigs(gateways) {
  let rows = []
  try {
    rows = await sql`
      SELECT gateway_name, enabled, is_default, mode,
             test_config, live_config, config
      FROM app.gateway_configs
    `
  } catch (err) {
    console.warn('[gateway:config] Could not load configs:', err.message)
    loaded = true
    return
  }

  configCache.clear()
  statusCache.clear()

  for (const row of rows) {
    configCache.set(row.gateway_name, {
      test: row.test_config || row.config || {},
      live: row.live_config || {},
    })
    statusCache.set(row.gateway_name, {
      enabled: row.enabled,
      isDefault: row.is_default,
      mode: row.mode || 'test',
    })
  }

  loaded = true
}

/**
 * Get the ACTIVE config for a gateway (resolved by current mode).
 * @param {string} gatewayName
 * @returns {Object}
 */
export function getConfig(gatewayName) {
  const configs = configCache.get(gatewayName)
  if (!configs) return {}
  const mode = statusCache.get(gatewayName)?.mode || 'test'
  return configs[mode] || {}
}

/**
 * Get a single config value for a gateway (from the active mode).
 * @param {string} gatewayName
 * @param {string} key
 * @returns {*}
 */
export function getConfigValue(gatewayName, key) {
  return getConfig(gatewayName)[key] ?? null
}

/**
 * Get configs for a specific mode (used by the Super Admin UI to show both).
 * @param {string} gatewayName
 * @param {'test'|'live'} mode
 * @returns {Object}
 */
export function getConfigForMode(gatewayName, mode) {
  const configs = configCache.get(gatewayName)
  if (!configs) return {}
  return configs[mode] || {}
}

/**
 * Get the current mode for a gateway.
 * @param {string} gatewayName
 * @returns {'test'|'live'}
 */
export function getGatewayMode(gatewayName) {
  return statusCache.get(gatewayName)?.mode || 'test'
}

/**
 * Check if a gateway is enabled.
 * @param {string} gatewayName
 * @returns {boolean}
 */
export function isGatewayEnabled(gatewayName) {
  return statusCache.get(gatewayName)?.enabled || false
}

/**
 * Get the name of the default gateway.
 * @returns {string|null}
 */
export function getDefaultGatewayName() {
  for (const [name, status] of statusCache) {
    if (status.isDefault && status.enabled) return name
  }
  for (const [name, status] of statusCache) {
    if (status.enabled) return name
  }
  return null
}

/**
 * Save gateway config for a specific mode.
 * @param {string} gatewayName
 * @param {'test'|'live'} mode - Which credential set to update
 * @param {Object} config - Key-value pairs for this mode
 * @param {{ enabled?: boolean, isDefault?: boolean, activeMode?: string }} [options]
 * @returns {Promise<void>}
 */
export async function saveConfig(gatewayName, mode, config, options = {}) {
  if (options.isDefault) {
    await sql`UPDATE app.gateway_configs SET is_default = FALSE WHERE is_default = TRUE`
  }

  const configColumn = mode === 'live' ? 'live_config' : 'test_config'

  await sql`
    INSERT INTO app.gateway_configs (gateway_name, enabled, is_default, mode, ${sql(configColumn)})
    VALUES (
      ${gatewayName},
      ${options.enabled ?? false},
      ${options.isDefault ?? false},
      ${options.activeMode || 'test'},
      ${sql.json(config)}
    )
    ON CONFLICT (gateway_name) DO UPDATE SET
      ${sql(configColumn)} = ${sql.json(config)},
      enabled = COALESCE(${options.enabled ?? null}, app.gateway_configs.enabled),
      is_default = COALESCE(${options.isDefault ?? null}, app.gateway_configs.is_default),
      mode = COALESCE(${options.activeMode ?? null}, app.gateway_configs.mode),
      updated_at = NOW()
  `

  // Update cache
  const existing = configCache.get(gatewayName) || { test: {}, live: {} }
  existing[mode] = config
  configCache.set(gatewayName, existing)

  const existingStatus = statusCache.get(gatewayName) || { enabled: false, isDefault: false, mode: 'test' }
  statusCache.set(gatewayName, {
    enabled: options.enabled ?? existingStatus.enabled,
    isDefault: options.isDefault ?? existingStatus.isDefault,
    mode: options.activeMode ?? existingStatus.mode,
  })
}

/**
 * Validate a config object against a gateway's configSchema for a specific mode.
 * Only validates fields belonging to the given mode group.
 * @param {Object} config
 * @param {import('./paymentGateway.js').GatewayConfigSchema} schema
 * @param {'test'|'live'} mode
 * @returns {string[]} error messages (empty if valid)
 */
export function validateConfig(config, schema, mode) {
  const errors = []
  const modeFields = schema.fields.filter((f) => f.group === mode)

  for (const field of modeFields) {
    const value = config[field.key]
    if (field.required && (!value || (typeof value === 'string' && value.trim() === ''))) {
      errors.push(`${field.label || field.key} is required`)
    }
    if (value && field.validation?.pattern) {
      if (!new RegExp(field.validation.pattern).test(String(value))) {
        errors.push(field.validation.message || `${field.label || field.key} is invalid`)
      }
    }
  }
  return errors
}

/**
 * Validate that a gateway can be enabled — checks that the active mode's
 * required fields are all filled.
 * @param {string} gatewayName
 * @param {import('./paymentGateway.js').GatewayConfigSchema} schema
 * @param {'test'|'live'} mode
 * @returns {string[]} error messages (empty if ready to enable)
 */
export function validateCanEnable(gatewayName, schema, mode) {
  const config = getConfigForMode(gatewayName, mode)
  return validateConfig(config, schema, mode)
}

export function invalidateCache() {
  configCache.clear()
  statusCache.clear()
  loaded = false
}
