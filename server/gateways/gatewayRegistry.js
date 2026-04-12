/**
 * Gateway registry — register, select, and retrieve payment gateway implementations.
 *
 * Supports a global default gateway and per-company overrides.
 * All server-side code outside gateway modules interacts with payments
 * exclusively through the gateway returned by `getGateway()`.
 */

/** @type {Map<string, import('./paymentGateway.js').default>} */
const gateways = new Map()

/** @type {string|null} */
let defaultGatewayName = null

/** @type {Map<string, string>} companyId → gateway name */
const companyOverrides = new Map()

/**
 * Register a gateway implementation under a given name.
 * @param {string} name - Unique gateway identifier (e.g., 'stripe')
 * @param {import('./paymentGateway.js').default} implementation - Object implementing the PaymentGateway interface
 */
export function registerGateway(name, implementation) {
  gateways.set(name, implementation)

  // Auto-set default if this is the first registered gateway
  if (defaultGatewayName === null) {
    defaultGatewayName = name
  }
}

/**
 * Set the global default gateway by name.
 * @param {string} name - Must match a previously registered gateway name
 * @throws {Error} If the gateway name is not registered
 */
export function setDefaultGateway(name) {
  if (!gateways.has(name)) {
    throw new Error(`Gateway "${name}" is not registered`)
  }
  defaultGatewayName = name
}

/**
 * Set a company-specific gateway override.
 * @param {string} companyId
 * @param {string} name - Must match a previously registered gateway name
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
 * @throws {Error} If no gateway is registered or the resolved name is missing
 */
export function getGateway(companyId) {
  const name = (companyId && companyOverrides.get(companyId)) || defaultGatewayName

  if (!name) {
    throw new Error('No payment gateway registered')
  }

  const gateway = gateways.get(name)
  if (!gateway) {
    throw new Error(`Gateway "${name}" is not registered`)
  }

  return gateway
}
