/**
 * Stripe-specific utility functions.
 * These helpers stay INSIDE the stripe/ directory — nothing here leaks to the gateway interface.
 */

import { getConfigValue } from '../configStore.js'

/** @type {import('stripe').Stripe | null} */
let stripeClient = null

/** @type {Promise<import('stripe').Stripe> | null} */
let initPromise = null

/** @type {string|null} last key used — reset client if key changes */
let lastKey = null

/**
 * Lazy-initialize and return the Stripe SDK client.
 * Reads the secret key from the gateway config store (database).
 * @returns {Promise<import('stripe').Stripe>}
 */
export async function getStripeClient() {
  const secretKey = getConfigValue('stripe', 'secretKey')
  if (!secretKey) {
    throw new Error('Stripe secret key is not configured. Set it in Super Admin → Payment Gateways.')
  }

  // Reset client if key changed (e.g., Super Admin updated credentials)
  if (stripeClient && lastKey !== secretKey) {
    stripeClient = null
    initPromise = null
  }

  if (stripeClient) return stripeClient

  if (!initPromise) {
    initPromise = (async () => {
      const { default: Stripe } = await import('stripe')
      stripeClient = new Stripe(secretKey, { apiVersion: '2024-06-20' })
      lastKey = secretKey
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

/**
 * Normalize a Stripe Account object into the generic AccountDetails shape.
 * @param {Object} account - Stripe Account object
 * @returns {import('../paymentGateway.js').AccountDetails}
 */
export function normalizeAccount(account) {
  const req = account.requirements || {}

  /** @param {string} reason */
  function mapOnboardingStatus(reason) {
    if (!reason && account.charges_enabled && account.payouts_enabled) return 'complete'
    if (reason === 'requirements.past_due') return 'restricted'
    if (req.currently_due?.length || req.eventually_due?.length) return 'in_progress'
    return 'not_started'
  }

  return {
    id: account.id,
    chargesEnabled: account.charges_enabled || false,
    payoutsEnabled: account.payouts_enabled || false,
    businessType: account.business_type || 'individual',
    businessProfile: {
      name: account.business_profile?.name || null,
      url: account.business_profile?.url || null,
      supportEmail: account.business_profile?.support_email || null,
      supportPhone: account.business_profile?.support_phone || null,
      mcc: account.business_profile?.mcc || null,
    },
    individual: account.individual
      ? {
          firstName: account.individual.first_name || null,
          lastName: account.individual.last_name || null,
          email: account.individual.email || null,
          phone: account.individual.phone || null,
          dob: account.individual.dob
            ? `${account.individual.dob.year}-${String(account.individual.dob.month).padStart(2, '0')}-${String(account.individual.dob.day).padStart(2, '0')}`
            : null,
          address: account.individual.address || null,
        }
      : null,
    company: account.company
      ? {
          name: account.company.name || null,
          taxId: account.company.tax_id_provided ? '••••' : null,
          registrationNumber: account.company.registration_number || null,
          address: account.company.address || null,
          phone: account.company.phone || null,
        }
      : null,
    bankAccount: null, // Fetched separately via external accounts
    requirements: {
      currentlyDue: req.currently_due || [],
      eventuallyDue: req.eventually_due || [],
      pastDue: req.past_due || [],
      currentDeadline: req.current_deadline
        ? new Date(req.current_deadline * 1000).toISOString()
        : null,
      disabledReason: req.disabled_reason || null,
      errors: (req.errors || []).map((e) => ({
        field: e.requirement || '',
        code: e.code || '',
        message: e.reason || '',
      })),
    },
    onboardingStatus: mapOnboardingStatus(req.disabled_reason),
  }
}

/**
 * Normalize a Stripe Person object into a generic shape.
 * @param {Object} person - Stripe Person object
 * @returns {Object}
 */
export function normalizePerson(person) {
  return {
    id: person.id,
    firstName: person.first_name || null,
    lastName: person.last_name || null,
    email: person.email || null,
    phone: person.phone || null,
    dob: person.dob
      ? `${person.dob.year}-${String(person.dob.month).padStart(2, '0')}-${String(person.dob.day).padStart(2, '0')}`
      : null,
    address: person.address || null,
    relationship: {
      owner: person.relationship?.owner || false,
      director: person.relationship?.director || false,
      representative: person.relationship?.representative || false,
      executive: person.relationship?.executive || false,
      percentOwnership: person.relationship?.percent_ownership ?? null,
    },
    requirements: {
      currentlyDue: person.requirements?.currently_due || [],
      eventuallyDue: person.requirements?.eventually_due || [],
      pastDue: person.requirements?.past_due || [],
      errors: (person.requirements?.errors || []).map((e) => ({
        field: e.requirement || '',
        code: e.code || '',
        message: e.reason || '',
      })),
    },
  }
}
