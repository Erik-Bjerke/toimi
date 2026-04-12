/**
 * Mollie-specific utility functions.
 * These helpers stay INSIDE the mollie/ directory — nothing here leaks to the gateway interface.
 */

import { getConfigValue } from '../configStore.js'

/** @type {import('@mollie/api-client').MollieClient | null} */
let mollieClient = null

/** @type {Promise<import('@mollie/api-client').MollieClient> | null} */
let initPromise = null

/** @type {string|null} last key used — reset client if key changes */
let lastKey = null

/**
 * Lazy-initialize and return the Mollie SDK client.
 * Reads the API key from the gateway config store (database).
 * @returns {Promise<import('@mollie/api-client').MollieClient>}
 */
export async function getMollieClient() {
  const apiKey = getConfigValue('mollie', 'apiKey')
  if (!apiKey) {
    throw new Error('Mollie API key is not configured. Set it in Super Admin → Payment Gateways.')
  }

  // Reset client if key changed
  if (mollieClient && lastKey !== apiKey) {
    mollieClient = null
    initPromise = null
  }

  if (mollieClient) return mollieClient

  if (!initPromise) {
    initPromise = (async () => {
      const { default: createMollieClient } = await import('@mollie/api-client')
      mollieClient = createMollieClient({ apiKey })
      lastKey = apiKey
      return mollieClient
    })()
  }

  return initPromise
}

/**
 * Convert an integer amount in smallest currency unit (cents) to Mollie's
 * decimal string format (e.g., 1050 → "10.50").
 * @param {number} amount - Amount in cents
 * @returns {string}
 */
export function formatMollieAmount(amount) {
  return (Math.round(Number(amount)) / 100).toFixed(2)
}

/**
 * Convert Mollie's decimal string amount back to integer cents (e.g., "10.50" → 1050).
 * @param {string} value - Mollie amount string
 * @returns {number}
 */
export function parseMollieAmount(value) {
  return Math.round(parseFloat(value) * 100)
}

/**
 * Map Mollie payment/refund/subscription statuses to generic gateway statuses.
 * @param {string} mollieStatus
 * @returns {string}
 */
export function mapMollieStatus(mollieStatus) {
  const statusMap = {
    // Payment statuses
    open: 'requires_action',
    pending: 'processing',
    authorized: 'processing',
    paid: 'succeeded',
    canceled: 'cancelled',
    expired: 'cancelled',
    failed: 'failed',

    // Refund statuses
    queued: 'pending',
    refunded: 'succeeded',
    processing: 'processing',

    // Subscription statuses
    active: 'active',
    suspended: 'past_due',
    completed: 'cancelled',
  }

  return statusMap[mollieStatus] || mollieStatus
}

/**
 * Sanitize metadata for Mollie — values must be strings, max 1 KB total.
 * @param {Object} [obj]
 * @returns {Record<string, string>}
 */
export function buildMetadata(obj) {
  if (!obj || typeof obj !== 'object') return {}

  /** @type {Record<string, string>} */
  const result = {}
  for (const [key, value] of Object.entries(obj)) {
    if (value != null) {
      result[key] = String(value)
    }
  }
  return result
}
