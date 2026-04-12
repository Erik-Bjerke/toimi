/**
 * Gateway config store — reads and writes gateway configurations from the database.
 *
 * Secret fields (type: 'secret' in the configSchema) are encrypted before
 * storage and decrypted on read using pgcrypto's symmetric encryption.
 * The encryption key is the only gateway-related env var: GATEWAY_ENCRYPTION_KEY.
 *
 * Config values are cached in memory after first load. Call `invalidateCache()`
 * or `loadConfigs()` to refresh after a Super Admin saves new settings.
 */

import { sql } from '../db/index.js'

/** @type {Map<string, Object>} gateway name → decrypted config */
const configCache = new Map()

/** @type {Map<string, { enabled: boolean, isDefault: boolean }>} */
const statusCache = new Map()

let loaded = false

/**
 * Get the encryption key for secret fields.
 * This is the ONLY payment-related env var — everything else is in the DB.
 * @returns {string}
 */
function getEncryptionKey() {
  const key = process.env.GATEWAY_ENCRYPTION_KEY
  if (!key) {
    throw new Error(
      'GATEWAY_ENCRYPTION_KEY environment variable is not set. ' +
      'This is required to encrypt/decrypt payment gateway credentials.',
    )
  }
  return key
}

/**
 * Encrypt a secret value using pgcrypto symmetric encryption.
 * @param {string} value
 * @returns {Promise<string>} hex-encoded encrypted value
 */
async function encryptValue(value) {
  const key = getEncryptionKey()
  const [row] = await sql`
    SELECT encode(pgp_sym_encrypt(${value}, ${key}), 'hex') AS encrypted
  `
  return row.encrypted
}

/**
 * Decrypt a secret value.
 * @param {string} encrypted - hex-encoded encrypted value
 * @returns {Promise<string>}
 */
async function decryptValue(encrypted) {
  const key = getEncryptionKey()
  const [row] = await sql`
    SELECT pgp_sym_decrypt(decode(${encrypted}, 'hex'), ${key}) AS decrypted
  `
  return row.decrypted
}

/**
 * Load all gateway configs from the database into the cache.
 * Decrypts secret fields based on the gateway's configSchema.
 * @param {Map<string, import('./paymentGateway.js').default>} gateways - registered gateway modules
 * @returns {Promise<void>}
 */
export async function loadConfigs(gateways) {
  const rows = await sql`
    SELECT gateway_name, enabled, is_default, config
    FROM app.gateway_configs
  `

  configCache.clear()
  statusCache.clear()

  for (const row of rows) {
    const gateway = gateways.get(row.gateway_name)
    const config = row.config || {}

    // Decrypt secret fields
    if (gateway?.configSchema?.fields) {
      const secretKeys = gateway.configSchema.fields
        .filter((f) => f.type === 'secret')
        .map((f) => f.key)

      for (const key of secretKeys) {
        if (config[key] && typeof config[key] === 'string' && config[key].length > 0) {
          try {
            config[key] = await decryptValue(config[key])
          } catch {
            console.warn(`[gateway:config] Failed to decrypt ${row.gateway_name}.${key}`)
            config[key] = ''
          }
        }
      }
    }

    configCache.set(row.gateway_name, config)
    statusCache.set(row.gateway_name, {
      enabled: row.enabled,
      isDefault: row.is_default,
    })
  }

  loaded = true
}

/**
 * Get the decrypted config for a gateway.
 * @param {string} gatewayName
 * @returns {Object} config key-value pairs
 */
export function getConfig(gatewayName) {
  if (!loaded) {
    throw new Error('Gateway configs not loaded yet — call loadConfigs() at startup')
  }
  return configCache.get(gatewayName) || {}
}

/**
 * Get a single config value for a gateway.
 * @param {string} gatewayName
 * @param {string} key
 * @returns {*}
 */
export function getConfigValue(gatewayName, key) {
  const config = getConfig(gatewayName)
  return config[key] ?? null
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
  // Fallback: first enabled gateway
  for (const [name, status] of statusCache) {
    if (status.enabled) return name
  }
  return null
}

/**
 * Save gateway config to the database.
 * Encrypts secret fields before storage.
 * @param {string} gatewayName
 * @param {Object} config - key-value pairs
 * @param {{ enabled?: boolean, isDefault?: boolean }} [options]
 * @param {import('./paymentGateway.js').default} gateway - the gateway module (for schema)
 * @returns {Promise<void>}
 */
export async function saveConfig(gatewayName, config, options = {}, gateway) {
  const encryptedConfig = { ...config }

  // Encrypt secret fields
  if (gateway?.configSchema?.fields) {
    const secretKeys = gateway.configSchema.fields
      .filter((f) => f.type === 'secret')
      .map((f) => f.key)

    for (const key of secretKeys) {
      if (encryptedConfig[key] && typeof encryptedConfig[key] === 'string' && encryptedConfig[key].length > 0) {
        encryptedConfig[key] = await encryptValue(encryptedConfig[key])
      }
    }
  }

  // If setting as default, clear other defaults first
  if (options.isDefault) {
    await sql`UPDATE app.gateway_configs SET is_default = FALSE WHERE is_default = TRUE`
  }

  await sql`
    INSERT INTO app.gateway_configs (gateway_name, enabled, is_default, config)
    VALUES (
      ${gatewayName},
      ${options.enabled ?? false},
      ${options.isDefault ?? false},
      ${sql.json(encryptedConfig)}
    )
    ON CONFLICT (gateway_name) DO UPDATE SET
      config = ${sql.json(encryptedConfig)},
      enabled = COALESCE(${options.enabled ?? null}, app.gateway_configs.enabled),
      is_default = COALESCE(${options.isDefault ?? null}, app.gateway_configs.is_default),
      updated_at = NOW()
  `

  // Update cache
  configCache.set(gatewayName, config)
  if (options.enabled != null || options.isDefault != null) {
    const existing = statusCache.get(gatewayName) || { enabled: false, isDefault: false }
    statusCache.set(gatewayName, {
      enabled: options.enabled ?? existing.enabled,
      isDefault: options.isDefault ?? existing.isDefault,
    })
  }
}

/**
 * Validate a config object against a gateway's configSchema.
 * Returns an array of error messages (empty if valid).
 * @param {Object} config
 * @param {import('./paymentGateway.js').GatewayConfigSchema} schema
 * @returns {string[]}
 */
export function validateConfig(config, schema) {
  const errors = []
  for (const field of schema.fields) {
    const value = config[field.key]
    if (field.required && (!value || (typeof value === 'string' && value.trim() === ''))) {
      errors.push(`${field.label || field.key} is required`)
    }
    if (value && field.validation?.pattern) {
      const regex = new RegExp(field.validation.pattern)
      if (!regex.test(String(value))) {
        errors.push(field.validation.message || `${field.label || field.key} is invalid`)
      }
    }
  }
  return errors
}

/**
 * Invalidate the config cache. Call after saving new settings.
 */
export function invalidateCache() {
  configCache.clear()
  statusCache.clear()
  loaded = false
}
