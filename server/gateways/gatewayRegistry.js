/**
 * Gateway registry — register, select, and retrieve payment gateway implementations.
 *
 * Supports a global default gateway and per-company overrides.
 * All server-side code outside gateway modules interacts with payments
 * exclusively through the gateway returned by `getGateway()`.
 *
 * Gateway credentials are stored in the database (app.gateway_configs),
 * managed via the Super Admin dashboard, and loaded at startup via the
 * config store. No payment-related env vars.
 */

import { loadConfigs, getDefaultGatewayName, isGatewayEnabled } from './configStore.js'

/** @type {Map<string, import('./paymentGateway.js').default>} */
const gateways = new Map()

/** @type {Map<string, string>} companyId → gateway name */
const companyOverrides = new Map()

/**
 * Register a gateway implementation under a given name.
 * Registration is lightweight — no validation at this point.
 * Config validation happens when configs are loaded from the DB.
 * @param {string} name - Unique gateway identifier (e.g., 'stripe')
 * @param {import('./paymentGateway.js').default} implementation
 */
export function registerGateway(name, implementation) {
  gateways.set(name, implementation)
}

/**
 * Initialize the registry by loading configs from the database.
 * Call this once at server startup (e.g., in a Nitro plugin).
 * @returns {Promise<void>}
 */
export async function initializeGateways() {
  await loadConfigs(gateways)
  console.log(
    `[gateway:registry] Initialized. Default: ${getDefaultGatewayName() || 'none'}. ` +
    `Registered: ${[...gateways.keys()].join(', ')}. ` +
    `Enabled: ${[...gateways.keys()].filter(isGatewayEnabled).join(', ') || 'none'}.`,
  )
}

/**
 * Set a company-specific gateway override.
 * @param {string} companyId
 * @param {string} name - Must match a registered gateway name
 * @throws {Error} If the gateway name is not registered
 */
export function setCompanyGateway(companyId, name) {
  if (!gateways.has(name)) {
    throw new Error(`Gateway "${name}" is not registered`)
  }
  companyOverrides.set(companyId, name)
}

/**
 * Get the active gateway for a given company, falling back to the global default.
 * @param {string} [companyId] - Optional company ID for company-specific override
 * @returns {import('./paymentGateway.js').default}
 * @throws {Error} If no gateway is registered/enabled or the resolved name is missing
 */
export function getGateway(companyId) {
  // Check company override first
  if (companyId) {
    const overrideName = companyOverrides.get(companyId)
    if (overrideName && gateways.has(overrideName) && isGatewayEnabled(overrideName)) {
      return gateways.get(overrideName)
    }
  }

  // Fall back to default
  const defaultName = getDefaultGatewayName()
  if (!defaultName) {
    throw new Error('No payment gateway is enabled. Configure one in Super Admin → Payment Gateways.')
  }

  const gateway = gateways.get(defaultName)
  if (!gateway) {
    throw new Error(`Gateway "${defaultName}" is not registered`)
  }

  return gateway
}

/**
 * Get a specific registered gateway by name (regardless of enabled status).
 * Used by Super Admin to configure gateways that aren't active yet.
 * @param {string} name
 * @returns {import('./paymentGateway.js').default|undefined}
 */
export function getGatewayByName(name) {
  return gateways.get(name)
}

/**
 * Get all registered gateways with their config schemas and enabled status.
 * Used by the Super Admin dashboard to render the Payment Gateways settings page.
 * @returns {Array<{ name: string, configSchema: import('./paymentGateway.js').GatewayConfigSchema, enabled: boolean, isDefault: boolean }>}
 */
export function listGateways() {
  const defaultName = getDefaultGatewayName()
  const result = []
  for (const [name, impl] of gateways) {
    result.push({
      name,
      configSchema: impl.configSchema || { fields: [], groups: [] },
      onboardingSchema: impl.onboardingSchema || { fields: [], groups: [], documentPurposes: [], supportsPersons: false, personRoles: [] },
      enabled: isGatewayEnabled(name),
      isDefault: name === defaultName,
    })
  }
  return result
}
