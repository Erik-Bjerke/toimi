/**
 * Stripe-specific utility functions.
 * These helpers stay INSIDE the stripe/ directory — nothing here leaks to the gateway interface.
 */

/** @type {import('stripe').Stripe | null} */
let stripeClient = null

/** @type {Promise<import('stripe').Stripe> | null} */
let initPromise = null

/**
 * Lazy-initialize and return the Stripe SDK client.
 * Uses STRIPE_SECRET_KEY from environment variables.
 * @returns {Promise<import('stripe').Stripe>}
 */
export async function getStripeClient() {
  if (stripeClient) return stripeClient

  if (!initPromise) {
    initPromise = (async () => {
      const { default: Stripe } = await import('stripe')
      const secretKey = process.env.STRIPE_SECRET_KEY
      if (!secretKey) {
        throw new Error('STRIPE_SECRET_KEY environment variable is not set')
      }
      stripeClient = new Stripe(secretKey, { apiVersion: '2024-06-20' })
      return stripeClient
    })()
  }

  return initPromise
}

/**
 * Ensure amount is an integer in the smallest currency unit (e.g., cents).
 * Rounds to nearest integer if a float is passed.
 * @param {number} amount
 * @returns {number}
 */
export function formatAmount(amount) {
  return Math.round(Number(amount))
}

/**
 * Map Stripe-specific payment intent / refund / payout statuses to generic statuses.
 * @param {string} stripeStatus
 * @returns {string}
 */
export function mapStripeStatus(stripeStatus) {
  const statusMap = {
    // PaymentIntent statuses
    requires_payment_method: 'requires_action',
    requires_confirmation: 'requires_action',
    requires_action: 'requires_action',
    processing: 'processing',
    requires_capture: 'processing',
    canceled: 'cancelled',
    succeeded: 'succeeded',

    // Refund statuses
    pending: 'pending',
    failed: 'failed',

    // Subscription statuses
    incomplete: 'incomplete',
    incomplete_expired: 'expired',
    trialing: 'trialing',
    active: 'active',
    past_due: 'past_due',
    unpaid: 'unpaid',

    // Payout statuses
    paid: 'paid',
    in_transit: 'in_transit',
  }

  return statusMap[stripeStatus] || stripeStatus
}

/**
 * Sanitize metadata for Stripe — all values must be strings.
 * Strips null/undefined values and converts everything else to string.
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
